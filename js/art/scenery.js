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
//   porchLayersSVG({ ...same options }) -> { floor, frame }: the porch split in two transparent layers
//          (railing and boards / posts, beam and eave), so distant birds can fly between them. Use it over
//          backdropSVG(id, { porch: false, foreground: false }).
//          holiday, year: the holiday dressing the porch (and the year on New Year's banner); night: which night
//          of a holiday it is (Hanukkah's candles, 1 to 8; default 8).
//
//   items: [{ id, spot }]  what is placed on the porch (spot = 'feeder' or a porch spot index).
//          The porch then draws ONLY the hardware those items need: a screw hook (or a hook on a
//          chain) over each hanging item, the long chains of a porch swing, and a warm pool of light
//          under each lantern at dusk and night. With no items the beam is bare.
//   hooks: [spotIndex]     alternative to items: draw just these beam hooks.
//   lamps: [{ x, y, r? }]  extra pools of lamplight on the boards (fractions of the design box).
//   lights: string lights pinned along the beam face; default on at dusk and night.
//   holiday: a holiday id from js/data/holidays.js ('christmas'): the porch dressed for it (HOLIDAY_ART; see
//          "holiday decorations" below). Null or an unknown id draws the porch exactly as before.
//   year:  for New Year, the year being welcomed (2027), cut out on a little banner; left out, the banner shows stars
//
// Each region has its own composition (horizon height, landmark, middle-distance motifs, the railing
// it is seen through and what grows beside the porch). In every one the top left under the beam,
// where toys hang, and the right-hand middle behind the feeder bracket stay fairly quiet.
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
//   Seasons: backdropSVG, porchSVG and porchLayersSVG take `season` ('winter' | 'spring' | 'summer' | 'fall' for the
//   temperate regions, 'dry' | 'green' for rainforest_lodge; js/data/seasons.js says which one it is). No season or a
//   season the region does not use draws the porch exactly as before; every season has its own look. SEASONS, seasonsFor(regionId).
//   seasonFxSVG(regionId, { season, timeOfDay, style = true }) -> transparent overlay of falling snow / petals / leaves /
//   rain (CSS-animated, SEASON_FX_CSS), for between the view and the porch layers. Recipes: SEASON_ART below.
//
// Everything is deterministic (seeded per region), self-contained, ids unique per call.

import { ITEM_MOUNT, ITEM_ANCHOR } from './items.js';
import { VIEW_ART_MODULES } from './views/index.js';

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
// The corner slots sit in from the edges so that a view a little taller than the design box (which
// crops the sides under "slice") still shows them whole.
const FLOOR = [[74, 552, 1], [196, 553, 1], [316, 552, 1], [100, 434, 0], [196, 435, 0], [290, 434, 0]];
const BACK_SCALE = 0.8, FRONT_MAX = 0.28, BACK_MAX = 0.24;
// the porch swing: seat bottom just above the boards; it hangs at one of three fixed places chosen so
// it stays clear of the feeder and of the back-row slot beside it
const SWING = { width: 0.36, seat: 422, x: [86, 86, 150, 86, 150, 250] };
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
    const hx = SWING.x[i], wpx = w * W;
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
  eastern_backyard: { hz: 204, sunX: 318, sunY: 86, dawnX: 300, duskX: 214, sky: ['#8fbfe0', '#aed3ea', '#c9e3f0', '#e3f1f2'], skyMix: null, clouds: 2,
    porch: { paint: '#f6efe0', wood: '#c69a6c', trim: 'scallop', rail: 'baluster', rug: ['#c8553d', '#f2c14e', '#5f9ea0', '#f4ead5'] } },
  pacific_coast: { hz: 238, sky: ['#9fb9c2', '#b7cdd2', '#cddcdc', '#e2eae6'], skyMix: ['#b9c6c6', 0.28], clouds: 2, sunX: 250, sunY: 80, duskX: 200, dawnX: 120,
    porch: { paint: '#8fa9b0', wood: '#a99a86', trim: 'shingle', rail: 'rope', rug: ['#3f6b78', '#eef2ea', '#c8553d', '#8fb0b8'] } },
  desert_canyon: { hz: 254, sky: ['#7fb9d9', '#a6d0e2', '#d3e3da', '#f4e3c4'], skyMix: ['#f0b98a', 0.08], clouds: 1, sunX: 318, sunY: 78, duskX: 300, dawnX: 96,
    porch: { paint: '#d98a5c', wood: '#c9a070', trim: 'viga', rail: 'adobe', rug: ['#b5402f', '#f4e3c4', '#2f6f78', '#e0a526'] } },
  english_hedgerow: { hz: 176, sky: ['#93bfdd', '#b3d3e6', '#cfe3ec', '#e9f1ea'], skyMix: null, clouds: 3, sunX: 318, sunY: 70, dawnX: 250, duskX: 120,
    porch: { paint: '#9dbb9a', wood: '#bf9a72', trim: 'thatch', rail: 'lattice', rug: ['#7d5a7a', '#eba59c', '#9dbb9a', '#fbf6ea'] } },
  rainforest_lodge: { hz: 158, sunX: 300, sunY: 64, dawnX: 196, duskX: 196, sky: ['#8fcfc6', '#b3dfcf', '#d3ecd3', '#eef4d3'], skyMix: ['#bfe3c9', 0.12], clouds: 2,
    porch: { paint: '#8a5f3f', wood: '#a87850', trim: 'palm', rail: 'bamboo', rug: ['#e9683f', '#2f7453', '#f2c14e', '#f4ead5'] } },
  outback_station: { hz: 266, sky: ['#6fb3df', '#98cbe6', '#c6e0e6', '#f3e2c6'], skyMix: ['#f2b68a', 0.06], clouds: 1, sunX: 300, sunY: 76, dawnX: 250, duskX: 236,
    porch: { paint: '#b9a48a', wood: '#b88860', trim: 'tin', rail: 'wire', rug: ['#c5683f', '#e9d6a8', '#6b8a7a', '#3b2f2a'] } },
};

// ───────────────────────── paper kit ─────────────────────────
function kit(seed, tod, season = null, rid = null, { stainAt = 1, grade = true, sid = null } = {}) {
  // the random stream is swappable: seasonal additions draw from their own stream (k.seasonal), so a season
  // never shifts where anything in the base scene lands
  let cur = rngFrom(seed), srnd = null;
  const rnd = () => cur();
  const m = MOOD[tod];
  const uid = `pbs${++UID}`;
  const defs = [];
  let o = [];
  let np = 0;
  const glows = {};
  const J = (a) => (rnd() - 0.5) * 2 * a;
  // seasons: a palette grade (map + hue rules, for the plants and the ground) and a light stain; both off without a season
  // a porch view other than the region's classic one (sid) has its own recipes; see viewSeasonArt
  const SS = season && rid ? (sid ? viewSeasonArt(sid, season) : SEASON_ART[rid]?.[season]) || null : null;
  const gradeFn = SS && (SS.map || SS.rules) ? makeGrade(SS) : null;
  const stainFn = SS?.stain ? (c) => mix(c, SS.stain[0], SS.stain[1] * stainAt) : null;
  let G = grade ? gradeFn : null;
  const T = !SS ? (c) => (c[0] === '#' ? mix(mix(c, m.c1, m.a1), m.c2, m.a2) : c)
    : (c) => { if (c[0] !== '#') return c; if (G) c = G(c); if (stainFn) c = stainFn(c); return mix(mix(c, m.c1, m.a1), m.c2, m.a2); };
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
    rnd, J, T, tod, m, uid, season: SS ? season : null, rid, ss: SS, sid: sid || rid, hz: (sid ? VIEW_ART[sid].R : REGION[rid] || REGION.eastern_backyard).hz,
    /** the palette grade on or off (the porch kit grades only what grows beside it) */
    grading(on) { const was = !!G; G = on ? gradeFn : null; return was; },
    /** draw seasonal additions: their own random stream, chosen colours (no grade) */
    seasonal(fn) {
      const pc = cur, pg = G;
      cur = srnd || (srnd = rngFrom(seed + '|' + season)); G = null;
      try { fn(); } finally { cur = pc; G = pg; }
    },
    /** run a drawing step but throw its output away (it still uses the random numbers it would have used) */
    ghost(fn) {
      const n = o.length, nd = defs.length, gk = new Set(Object.keys(glows));
      fn();
      o.length = n; defs.length = nd;
      for (const key of Object.keys(glows)) if (!gk.has(key)) delete glows[key];
    },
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
  if (k.ss?.sky) { const [sc, sa] = k.ss.sky; cols = cols.map((c, i) => mix(c, sc, sa * (tod === 'day' ? 1 : tod === 'night' ? 0.22 : 0.5) * (k.ss.skyTop === false ? i / (cols.length - 1) : 1))); }
  const hz = R.hz;
  // one smooth wash of sky paper, then two low-contrast torn sheets so it still feels cut and layered
  const gid = `${k.uid}sky`;
  k.def(`<linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="${hz + 30}" gradientUnits="userSpaceOnUse">${cols.map((c, i) => `<stop offset="${f(i / (cols.length - 1) * 100) / 100}" stop-color="${c}"/>`).join('')}</linearGradient>`);
  k.raw(`<rect x="-8" y="-8" width="${W + 16}" height="${H + 16}" fill="url(#${gid})"/>`);
  [0.5, 0.8].forEach((t, i) => {
    const ph = rnd() * 6, amp = 4 + rnd() * 3;
    k.torn((x) => hz * t + Math.sin(x / 80 + ph) * amp, mix(cols[i + 2], cols[i + 1], 0.25), { raw: true, jag: 1.6, rimW: 1.4, so: 0.04, o: 0.5 });
  });
  // sun / moon (a view under trees can ask for R.softSun: only the glow of the light, never a disc or a moon)
  if (R.softSun) {
    if (tod === 'night') for (let i = 0; i < 12; i++) k.dot(rnd() * W, 40 + rnd() * (hz - 60), 0.7 + rnd() * 0.7, '#fdf6dc', { raw: true, o: 0.4 + rnd() * 0.3 });
    else k.glow(tod === 'day' ? R.sunX || 290 : tod === 'dawn' ? R.dawnX || 96 : R.duskX || 286, tod === 'day' ? R.sunY || 66 : hz - 40, 130, tod === 'dusk' ? '#ffc56e' : '#fff6d8', tod === 'day' ? 0.35 : 0.45);
  } else if (tod === 'night') {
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
// Every region has its own composition: its own horizon height, where and how big its landmark is,
// and a middle distance full of small cut-paper motifs. Two zones stay calm in every one: the top
// left under the beam (where toys hang) and the right-hand middle behind the feeder bracket.
const SCENE = {};

function rock(k, x, y, w, h, col) {
  k.cut([[x - w / 2, y, 1], [x - w * 0.44, y - h * 0.55], [x - w * 0.14, y - h], [x + w * 0.26, y - h * 0.88], [x + w / 2, y - h * 0.32], [x + w / 2, y, 1]], col, { jit: 0.7, so: 0.18 });
  k.line([[x - w * 0.12, y - h * 0.86], [x + w * 0.02, y - h * 0.3]], mix(col, '#3b2f2a', 0.3), 0.8, { o: 0.5 });
}
// a pointed leaf with a mid-rib (P maps along / across the leaf)
function leafCut(k, x, y, len, ang, col, vein, wid = 0.3, opt = {}) {
  const r = ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), w = len * wid;
  const P = (t, u) => [x + c * len * t - s * w * u, y + s * len * t + c * w * u];
  k.cut([[...P(0, 0), 1], P(0.2, 0.8), P(0.55, 1), P(0.85, 0.6), [...P(1, 0), 1], P(0.85, -0.6), P(0.55, -1), P(0.2, -0.8)], col, { jit: 0.8, ...opt });
  if (vein) {
    k.line([P(0.03, 0), P(0.95, 0)], vein, Math.max(0.8, len / 90));
    if (len > 40) for (const t of [0.3, 0.55, 0.75]) { k.line([P(t, 0), P(t + 0.12, 0.7 * Math.sin(Math.PI * t))], vein, 0.8); k.line([P(t, 0), P(t + 0.12, -0.7 * Math.sin(Math.PI * t))], vein, 0.8); }
  }
}
// a fern / palm frond: a rib with a zigzag of leaflets, drooping
function frond(k, x, y, len, ang, col, droop = 0.25) {
  const r = ang * Math.PI / 180, pts = [], L = [], Rr = [], n = 9;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = r + droop * t * t * (Math.cos(r) >= 0 ? 1 : -1);
    const px = x + Math.cos(r) * len * t + Math.cos(a) * 0, py = y + Math.sin(r) * len * t + droop * len * t * t;
    pts.push([px, py]);
    const lw = len * 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05));
    const nx = -Math.sin(a), ny = Math.cos(a);
    L.push([px + nx * lw + Math.cos(a) * lw * 0.5, py + ny * lw + Math.sin(a) * lw * 0.5, 1]); L.push([px, py, 1]);
    Rr.unshift([px - nx * lw + Math.cos(a) * lw * 0.5, py - ny * lw + Math.sin(a) * lw * 0.5, 1]); Rr.unshift([px, py, 1]);
  }
  k.cut([...L, ...Rr], col, { smooth: false, jit: 0.4, so: 0.14 });
  k.line(pts, mix(col, '#1f1820', 0.25), 1, { smooth: true, o: 0.7 });
}
// a rounded tree: trunk + three or four lumpy paper crowns
function roundTree(k, x, base, h, r, trunk, cols) {
  k.cut([[x - r * 0.12, base, 1], [x - r * 0.08, base - h * 0.5], [x + r * 0.08, base - h * 0.5], [x + r * 0.14, base, 1]], trunk, { jit: 0.5 });
  const cy = base - h + r * 0.8;
  k.blob(x - r * 0.42, cy + r * 0.2, r * 0.7, r * 0.6, cols[0], { lump: 0.12 });
  k.blob(x + r * 0.4, cy + r * 0.25, r * 0.66, r * 0.56, cols[1 % cols.length], { lump: 0.12 });
  k.blob(x, cy - r * 0.15, r * 0.74, r * 0.62, cols[2 % cols.length], { lump: 0.12 });
}
function hydrangea(k, x, y, r, col) {
  k.blob(x, y, r, r * 0.86, col, { lump: 0.16, n: 9 });
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + k.rnd(); k.dot(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.45, r * 0.13, mix(col, '#fffaf0', 0.45)); }
}
function stalkFlower(k, x, base, h, col, centre = '#f2c14e', lean = 0) {
  k.line([[x, base], [x + lean * 0.5, base - h * 0.5], [x + lean, base - h]], '#4f7a4a', 2, { smooth: true });
  leafCut(k, x, base - h * 0.2, 14, -150, '#5f8f55', null, 0.32, { sh: false });
  leafCut(k, x, base - h * 0.32, 13, -30, '#6b9c5c', null, 0.32, { sh: false });
  for (let i = 0; i < 4; i++) {
    const t = 0.5 + i * 0.16, fx = x + lean * t, fy = base - h * t, rr = 5.6 - i * 0.8;
    k.blob(fx, fy, rr, rr * 0.92, col, { n: 7, so: 0.16, lump: 0.08 });
    k.dot(fx, fy, rr * 0.3, centre);
  }
}
function tuftTall(k, x, y, s, col) {
  for (const a of [-34, -16, -4, 10, 26, 40]) k.line([[x, y], [x + Math.sin(a * Math.PI / 180) * 10 * s, y - 9 * s], [x + Math.sin(a * Math.PI / 180) * 22 * s, y - Math.cos(a * Math.PI / 180) * 20 * s]], col, 1.3, { smooth: true });
}

// ── eastern woodland garden: a vegetable garden and clothesline in the middle, barn and silo far off,
//    a white steeple in the trees, a picket fence and hydrangeas by the porch
SCENE.eastern_backyard = (k, R) => {
  const hz = R.hz;
  // far tree line and the steeple
  k.torn((x) => hz - 22 + bumps(x, 26, 9, 3) + Math.sin(x / 70) * 5, '#9cbf9a', { jag: 1.1 });
  const sx = 196;
  k.rect(sx - 5, hz - 44, 10, 28, '#f6efe0', { jit: 0.3 }); k.poly([[sx - 7, hz - 44], [sx, hz - 66], [sx + 7, hz - 44]], '#e9dfc8', { jit: 0.3 });
  k.torn((x) => hz - 8 + bumps(x, 34, 8, 11) + Math.sin(x / 90 + 1) * 3, '#84ad80', { jag: 1.1 });
  at(k, 'treeline');
  k.torn((x) => hz + 4 + Math.sin(x / 120 + 2) * 6, '#a2c77f', { jag: 1.2 });
  // barn and silo, a size you can see
  const bx = 92, by = hz + 26;
  k.rect(bx - 12, by - 58, 16, 58, '#c9c5b8', { jit: 0.4 }); k.blob(bx - 4, by - 58, 8, 5, '#a5a091', { n: 8 });
  for (let i = 1; i < 5; i++) k.line([[bx - 12, by - 58 + i * 12], [bx + 4, by - 58 + i * 12]], '#a5a091', 0.8);
  k.rect(bx + 2, by - 38, 62, 38, '#c8553d', { jit: 0.5 });
  k.poly([[bx - 3, by - 36], [bx + 12, by - 56], [bx + 54, by - 56], [bx + 69, by - 36]], '#5b4a44', { jit: 0.5 });
  k.rect(bx + 22, by - 24, 22, 24, '#f4ead5', { sh: false, jit: 0.3 });
  k.line([[bx + 22, by - 24], [bx + 44, by]], '#c8553d', 1.6); k.line([[bx + 44, by - 24], [bx + 22, by]], '#c8553d', 1.6);
  k.rect(bx + 28, by - 34, 10, 7, '#f4ead5', { sh: false, jit: 0.2 });
  for (const x of [bx + 8, bx + 50]) for (let i = 0; i < 4; i++) k.line([[x + i * 3, by - 34], [x + i * 3, by - 2]], '#a23f2c', 0.6, { o: 0.5 });
  at(k, 'barn');
  // mown lawn
  const mown = k.pat('stripes', '#93bd7a', '#8ab86e', 26, 70);
  k.torn((x) => hz + 30 + Math.sin(x / 130 + 1) * 4, mown, { jag: 1.2, raw: true });
  // apple tree on the left, low, with the clothesline running from it
  part(k, 'apple', () => roundTree(k, 34, hz + 104, 98, 38, '#7a5a44', ['#5f8f55', '#76a565', k.pat('dots', '#6b9c5c', '#86b273', 10)]));
  part(k, 'apples', () => { for (const [x, y] of [[14, hz + 30], [44, hz + 22], [58, hz + 40], [26, hz + 46], [36, hz + 8]]) k.blob(x, y, 4, 4, '#c8402f', { sh: false, n: 6 }); });
  k.rect(160, hz + 40, 4, 66, '#8a6a4a', { jit: 0.3 });
  const line = [[40, hz + 46], [100, hz + 56], [162, hz + 44]];
  k.line(line, '#f6efe0', 1, { smooth: true, raw: true, o: 0.9 });
  part(k, 'laundry', () => {
    const wash = [['#eba59c', 14, 16], [k.pat('gingham', '#5f9ea0', '#f4ead5', 6), 18, 20], ['#f2c14e', 10, 13], ['#f4ead5', 16, 22]];
    wash.forEach(([c, w, h], i) => { const x = 58 + i * 24, y = hz + 50 + Math.sin((x - 40) / 122 * Math.PI) * 6 - (x > 100 ? (x - 100) * 0.16 : 0); k.cut([[x, y, 1], [x + w, y, 1], [x + w + 1, y + h, 1], [x + w * 0.5, y + h - 3], [x - 1, y + h, 1]], c, { smooth: false, jit: 0.6, so: 0.16 }); k.dot(x + 2, y, 1.4, '#a9865a'); k.dot(x + w - 2, y, 1.4, '#a9865a'); });
  });
  // the vegetable garden: three raised beds, a bean teepee, sunflowers
  for (const [x, y, w] of [[176, hz + 78, 92], [282, hz + 72, 88], [210, hz + 106, 120]]) {
    k.poly([[x, y], [x + w, y - 2], [x + w + 4, y + 12], [x - 4, y + 14]], '#8a6040', { jit: 0.6, so: 0.2 });
    k.poly([[x + 2, y + 1], [x + w - 2, y - 1], [x + w, y + 5], [x, y + 6]], '#5b4433', { sh: false, jit: 0.4 });
    for (let i = 0; i < Math.floor(w / 16); i++) { const cx = x + 10 + i * 16, cy = y - 2; k.blob(cx, cy, 6.4, 4.6, i % 2 ? '#7fb06a' : '#a7cf8a', { n: 8, so: 0.14 }); k.line([[cx - 3, cy], [cx + 3, cy - 1]], '#5f8f55', 0.8); }
  }
  at(k, 'beds');
  for (const [x, y] of [[300, hz + 34], [316, hz + 30], [332, hz + 35]]) k.line([[x, y + 34], [x + 2, y]], '#7a5a44', 1.6);
  k.line([[300, hz + 68], [316, hz + 22], [332, hz + 68]], '#7a5a44', 1.4);
  part(k, 'beans', () => { for (let i = 0; i < 7; i++) k.blob(302 + i * 5, hz + 62 - i * 6 + (i % 2) * 3, 3.6, 2.8, '#6b9c5c', { n: 6, sh: false }); });
  part(k, 'sunflowers', () => { for (const [x, h] of [[372, 64], [384, 56]]) { k.line([[x, hz + 92], [x - 2, hz + 92 - h]], '#5f8f55', 2); k.blob(x - 2, hz + 92 - h, 8, 8, '#f2c14e', { n: 10 }); k.dot(x - 2, hz + 92 - h, 3.4, '#6b4a33'); } });
  // picket fence just above the rail
  k.torn((x) => hz + 112 + Math.sin(x / 140 + 1) * 3, '#80ad64', { jag: 1.2 });
  for (let x = 4; x < W + 10; x += 15) k.poly([[x, hz + 118], [x + 4.5, hz + 111], [x + 9, hz + 118], [x + 9, hz + 150], [x, hz + 150]], '#f6efe0', { sh: x % 30 < 15, jit: 0.4, so: 0.12 });
  k.rect(-4, hz + 122, W + 8, 4, '#e9dfc8', { sh: false, jit: 0.4 }); k.rect(-4, hz + 136, W + 8, 4, '#e9dfc8', { sh: false, jit: 0.4 });
  at(k, 'fence');
  k.torn((x) => hz + 150 + Math.sin(x / 100 + 3) * 3, '#76a35c', { jag: 1.2 });
  part(k, 'fireflies', () => fireflies(k, 6));
};

// ── misty pacific: a lighthouse on a rocky point mid-left, a big fir headland on the right, sea
//    stacks, then a driftwood beach with dune grass and an upturned dory
SCENE.pacific_coast = (k, R) => {
  const hz = R.hz;
  // far ridges in the mist
  k.torn((x) => hz - 46 + Math.sin(x / 60) * 10 + Math.sin(x / 23 + 1) * 3, '#b4c6c6', { jag: 1.4, so: 0.06 });
  at(k, 'farRidge');
  k.torn((x) => hz - 24 + Math.sin(x / 45 + 2) * 7, '#9ab3b1', { jag: 1.3, so: 0.08 });
  // the sea
  k.torn((x) => hz + Math.sin(x / 50) * 0.8, '#6f9fa8', { jag: 0.7, rimW: 1.2 });
  // sea stacks
  k.cut([[40, hz + 16, 1], [46, hz - 14], [56, hz - 36], [70, hz - 32], [74, hz - 6], [80, hz + 16, 1]], '#4a5a5c', { jit: 1 });
  k.blob(62, hz - 34, 8, 3.4, '#6f8f5b', { sh: false, n: 6 });
  k.cut([[86, hz + 16, 1], [90, hz - 4], [98, hz - 14], [104, hz - 2], [108, hz + 16, 1]], '#566a6c', { jit: 0.8 });
  // the lighthouse on its rocky point
  k.cut([[118, hz + 26, 1], [136, hz + 2], [160, hz - 8], [196, hz - 4], [222, hz + 12], [232, hz + 26, 1]], '#6f7f78', { jit: 1 });
  k.cut([[130, hz + 8], [160, hz - 6], [196, hz - 2], [210, hz + 8]], '#7c9f86', { jit: 0.8, sh: false });
  const lx = 176, ly = hz - 6;
  k.poly([[lx - 9, ly], [lx - 6, ly - 58], [lx + 6, ly - 58], [lx + 9, ly]], '#f6f1e3', { jit: 0.3 });
  for (const y of [ly - 16, ly - 38]) k.poly([[lx - 8.4, y], [lx + 8.4, y], [lx + 7.6, y - 8], [lx - 7.6, y - 8]], '#c8553d', { sh: false, jit: 0.2 });
  k.rect(lx - 6, ly - 68, 12, 10, k.lit ? '#ffe39a' : '#dce8e6', { jit: 0.3, raw: k.lit });
  k.poly([[lx - 9, ly - 68], [lx, ly - 78], [lx + 9, ly - 68]], '#c8553d', { jit: 0.3 });
  k.rect(lx + 9, ly - 14, 22, 14, '#f6f1e3', { jit: 0.3 }); k.poly([[lx + 7, ly - 14], [lx + 20, ly - 22], [lx + 33, ly - 14]], '#c8553d', { jit: 0.3 });
  at(k, 'point');
  if (k.lit) { k.glow(lx, ly - 63, 34, k.m.glow, 0.9); k.raw(`<path d="M${lx} ${ly - 63}L${lx - 120} ${ly - 82}L${lx - 120} ${ly - 50}Z" fill="#fff3c4" opacity=".16"/>`); }
  // swell lines
  part(k, 'swell', () => { for (const [x, y, w] of [[240, hz + 10, 44], [300, hz + 16, 36], [20, hz + 26, 40], [200, hz + 34, 60], [320, hz + 40, 40]]) k.cut([[x, y, 1], [x + w * 0.5, y - 2.4], [x + w, y, 1], [x + w * 0.5, y + 1.2]], '#eef4ef', { sh: false, o: 0.8, jit: 0.5 }); });
  at(k, 'surf');
  k.torn((x) => hz - 12 + Math.sin(x / 80) * 5, '#f2f4ee', { o: 0.3, rim: false, jag: 2, bottom: hz + 6 });
  at(k, 'mist');
  // fir headland on the right edge, behind the corner post
  k.cut([[260, hz + 40, 1], [300, hz + 8], [350, hz - 6], [W + 10, hz - 10, 1], [W + 10, hz + 40, 1]], '#56705f', { jit: 1 });
  fir(k, 372, hz + 14, 190, 40, '#35594c', 6);
  fir(k, 336, hz + 12, 120, 28, '#4f7566', 5);
  at(k, 'headland');
  // the beach: wet sand, dry sand, driftwood and dune grass
  k.torn((x) => hz + 42 + Math.sin(x / 60) * 3, '#cdbf9f', { jag: 1.1 });
  k.torn((x) => hz + 56 + Math.sin(x / 90 + 2) * 5, '#e3d6b4', { jag: 1.3 });
  // upturned dory
  k.cut([[212, hz + 88, 1], [218, hz + 72], [250, hz + 66], [286, hz + 70], [296, hz + 88, 1]], '#c8553d', { jit: 0.6 });
  k.line([[216, hz + 80], [292, hz + 79]], '#f4ead5', 3); k.line([[226, hz + 70], [228, hz + 87]], '#a23f2c', 0.8, { o: 0.6 });
  // driftwood logs, bleached
  const log = (x1, y1, x2, y2, w) => { k.line([[x1, y1], [x2, y2]], '#cfc3ae', w, { sh: true }); k.line([[x1 + 4, y1 - w * 0.15], [x2 - 6, y2 - w * 0.15]], '#a5a091', 0.8, { o: 0.7 }); k.blob(x2, y2, w * 0.3, w * 0.42, '#b8ab94', { n: 7, sh: false }); k.line([[x1 + (x2 - x1) * 0.6, y1 + (y2 - y1) * 0.6], [x1 + (x2 - x1) * 0.6 + 10, y1 + (y2 - y1) * 0.6 - 9]], '#cfc3ae', w * 0.35); };
  log(20, hz + 84, 120, hz + 78, 9); log(60, hz + 96, 168, hz + 102, 11);
  rock(k, 196, hz + 104, 24, 14, '#7f8a84'); rock(k, 330, hz + 100, 30, 16, '#6f7a74');
  // dune grass and sea-pink
  for (const [x, y, s] of [[10, hz + 108, 1.1], [130, hz + 74, 0.8], [178, hz + 98, 0.9], [306, hz + 102, 1], [366, hz + 104, 1.2], [250, hz + 100, 0.8]]) tuftTall(k, x, y, s, '#9a9a5a');
  part(k, 'seapink', () => { for (const [x, y] of [[150, hz + 106], [276, hz + 96], [108, hz + 104]]) { k.dot(x, y - 3, 2.6, '#eba59c'); k.dot(x + 4, y - 1, 2.2, '#f3c3c6'); } });
  at(k, 'dunes');
  k.torn((x) => hz + 106 + Math.sin(x / 90 + 4) * 4, '#d8c9a4', { jag: 1.3 });
  if (k.tod !== 'night') for (const [x, y, s] of [[96, 118, 1], [124, 132, 0.7], [222, 100, 0.8]]) k.line([[x - 8 * s, y - 2 * s], [x - 3 * s, y - 5 * s], [x, y], [x + 3 * s, y - 5 * s], [x + 8 * s, y - 2 * s]], '#4a5a5c', 1.3, { smooth: true });
};

// ── red-rock desert: a big sky, a long flat mesa, a striped cliff on the left edge, a dry wash
//    winding up to the porch past cholla, barrel cactus, ocotillo and one tall saguaro
SCENE.desert_canyon = (k, R) => {
  const hz = R.hz;
  // distant buttes
  const step = (x) => (x < 40 ? -14 : x < 96 ? -30 : x < 112 ? -18 : x < 300 ? -48 : x < 330 ? -26 : -16);
  k.torn((x) => hz + step(x) + Math.sin(x / 20) * 1.2, '#e8bfa6', { jag: 1.2 });
  const strata = k.pat('stripes', '#d0805c', '#da9068', 12, 90);
  k.cut([[100, hz + 4, 1], [118, hz - 30, 1], [134, hz - 36, 1], [138, hz - 54, 1], [276, hz - 58, 1], [282, hz - 40, 1], [300, hz - 34, 1], [318, hz + 4, 1]], strata, { smooth: false, jit: 1 });
  k.cut([[138, hz - 54, 1], [276, hz - 58, 1], [274, hz - 50, 1], [140, hz - 47, 1]], '#c06a48', { smooth: false, sh: false, o: 0.6 });
  // the striped cliff on the left edge
  const cliff = k.pat('stripes', '#c25a3a', '#cf6c48', 16, 90);
  k.cut([[-10, hz + 30, 1], [-10, hz - 66, 1], [20, hz - 70, 1], [26, hz - 56, 1], [48, hz - 52, 1], [54, hz - 24, 1], [70, hz - 14, 1], [80, hz + 30, 1]], cliff, { smooth: false, jit: 1.2 });
  k.cut([[-10, hz - 66, 1], [20, hz - 70, 1], [26, hz - 56, 1], [12, hz - 20, 1], [-10, hz - 10, 1]], '#a9472c', { smooth: false, sh: false, o: 0.5 });
  // desert floor
  k.torn((x) => hz + 6 + Math.sin(x / 100) * 3, '#e6b987', { jag: 1.3 });
  saguaro(k, 92, hz + 18, 0.22); saguaro(k, 346, hz + 14, 0.18);
  // the dry wash: a pale sandy ribbon winding up from the porch to the mesa
  k.cut([[196, hz + 10, 1], [210, hz + 10], [226, hz + 30], [218, hz + 52], [250, hz + 78], [280, hz + 100, 1], [196, hz + 100, 1], [196, hz + 80], [178, hz + 52], [194, hz + 30]], '#f3dcb6', { sh: false, jit: 1 });
  for (const [x, y, w, h, c] of [[170, hz + 40, 20, 12, '#b5704a'], [236, hz + 60, 16, 9, '#c88a5a'], [290, hz + 86, 30, 16, '#a9603e'], [36, hz + 74, 26, 14, '#b5704a'], [150, hz + 82, 14, 8, '#c88a5a']]) rock(k, x, y, w, h, c);
  // tall saguaro (centre-left, a real size), cholla, barrel cactus, ocotillo
  saguaro(k, 150, hz + 76, 0.78, '#5f9163');
  at(k, 'saguaro');
  const cholla = (x, y, s) => {
    const st = [[[x, y], [x, y - 22 * s]], [[x, y - 14 * s], [x - 9 * s, y - 24 * s]], [[x, y - 18 * s], [x + 10 * s, y - 30 * s]], [[x - 9 * s, y - 24 * s], [x - 12 * s, y - 32 * s]]];
    for (const p of st) k.line(p, '#9ab07a', 5.4 * s, { sh: true });
    for (const p of st) k.line(p, '#f1ead0', 5.4 * s, { o: 0.45, dash: '1 2' });
  };
  cholla(56, hz + 92, 1.1); cholla(332, hz + 62, 0.9); cholla(262, hz + 32, 0.6);
  for (const [x, y, r] of [[96, hz + 96, 9], [114, hz + 98, 6], [358, hz + 92, 8]]) {
    k.blob(x, y - r, r, r * 1.1, '#6f9a68', { n: 10, lump: 0.04 });
    for (let i = -2; i <= 2; i++) k.line([[x + i * r * 0.35, y - r * 2], [x + i * r * 0.42, y]], '#4f7a4a', 0.7);
    k.blob(x, y - r * 2.05, r * 0.5, r * 0.3, '#f2c14e', { n: 7, sh: false });
  }
  at(k, 'flowers');
  const oco = (x, y) => { for (const [dx, h] of [[-12, 66], [-6, 80], [0, 86], [7, 74], [13, 60]]) { k.line([[x, y], [x + dx * 0.5, y - h * 0.5], [x + dx, y - h]], '#6e5a44', 1.6, { smooth: true }); part(k, 'ocoBloom', () => k.line([[x + dx * 0.95, y - h * 0.92], [x + dx, y - h]], '#d6402f', 3.4)); } };
  oco(380, hz + 74);
  k.torn((x) => hz + 100 + Math.sin(x / 120 + 4) * 4, '#d69b66', { jag: 1.3 });
  for (const [x, y] of [[20, hz + 104], [190, hz + 106], [300, hz + 104]]) tuft(k, x, y, 0.9, '#b8963f');
};

// ── english hedgerow: a high horizon of patchwork fields stitched with hedges, a church tower,
//    sheep in the near field, a dry-stone wall with a five-bar gate, a lane and a thatched cottage
SCENE.english_hedgerow = (k, R) => {
  const hz = R.hz;
  k.torn((x) => hz - 18 + Math.sin(x / 80 + 1) * 8, '#b7d3aa', { jag: 1.1 });
  // church tower in the far trees
  k.rect(150, hz - 46, 14, 34, '#c9c5b8', { jit: 0.4 }); for (let i = 0; i < 3; i++) k.rect(150 + i * 5, hz - 50, 3, 4, '#c9c5b8', { sh: false, jit: 0.2 });
  part(k, 'copse', () => { for (let i = 0; i < 9; i++) k.blob(110 + i * 12, hz - 14 - (i % 3) * 3, 9, 8, i % 2 ? '#7fa874' : '#6f9a68', { sh: false, n: 8 }); });
  // patchwork fields: rows of fields, each with its own paper, hedges between them
  const rows = [hz - 8, hz + 18, hz + 48, hz + 84];
  const papers = [
    [k.pat('stripes', '#a9cf88', '#9cc47a', 7, -20), '#e3cf7a', k.pat('stripes', '#bcd99a', '#b0d08c', 6, 30), '#9cc47a', k.pat('stripes', '#e3cf7a', '#dac46c', 6, 70)],
    ['#8fbf6e', k.pat('stripes', '#e8d58a', '#ddc777', 7, 10), '#a9cf88', k.pat('gingham', '#9cc47a', '#b5d696', 8), '#c8d98a'],
    [k.pat('stripes', '#9cc47a', '#8fbf6e', 9, -40), '#b5d696', '#e3cf7a', k.pat('stripes', '#a2c77f', '#94bd72', 8, 50)],
  ];
  for (let r = 0; r < 3; r++) {
    const y0 = rows[r], y1 = rows[r + 1], cols = papers[r], n = cols.length;
    let x0 = -10;
    for (let i = 0; i < n; i++) {
      const x1 = i === n - 1 ? W + 10 : x0 + (W + 20) / n + k.J(18);
      const s0 = (r + 1) * 6, s1 = (r + 1) * 12;
      k.poly([[x0 + (x0 - 195) * 0.02, y0], [x1 + (x1 - 195) * 0.02, y0], [x1 + (x1 - 195) * 0.12 + s0, y1], [x0 + (x0 - 195) * 0.12 + s0, y1]], cols[i], { sh: false, jit: 1 });
      if (i < n - 1) k.line([[x1 + (x1 - 195) * 0.02, y0], [x1 + (x1 - 195) * 0.12 + s0, y1]], '#4f7a4a', 2.4 + r, { dash: '4 2' });
      x0 = x1; void s1;
    }
    k.torn((x) => y1 + bumps(x, 14 + r * 6, 2.5 + r * 1.5, r * 9), '#4f7a4a', { jag: 1, bottom: y1 + 3 + r * 2, so: 0.12 });
    for (let i = 0; i < 4 + r; i++) { const x = 20 + k.rnd() * 350; k.blob(x, y1 - 4 - r * 2, 5 + r * 3, 5 + r * 3, '#5f8f55', { n: 8, so: 0.12 }); }
  }
  at(k, 'hedges');
  // the cottage, sat in the middle field
  const cx = 186, cy = hz + 40;
  k.rect(cx + 34, cy - 24, 8, 18, '#b9735a', { jit: 0.4 });
  k.rect(cx, cy, 56, 34, '#f6efe0', { jit: 0.5 });
  windowGlow(k, cx + 6, cy + 14, 10, 10); windowGlow(k, cx + 40, cy + 14, 10, 10);
  k.cut([[cx + 23, cy + 34, 1], [cx + 23, cy + 20], [cx + 28, cy + 16], [cx + 33, cy + 20], [cx + 33, cy + 34, 1]], '#5f9ea0', { sh: false, jit: 0.3 });
  k.cut([[cx - 7, cy + 6, 1], [cx - 2, cy - 10], [cx + 14, cy - 22], [cx + 42, cy - 22], [cx + 58, cy - 10], [cx + 63, cy + 6, 1], [cx + 44, cy + 3], [cx + 28, cy + 8], [cx + 12, cy + 3]], '#c39a62', { jit: 0.5 });
  for (let i = 0; i < 6; i++) k.line([[cx + 3 + i * 10, cy - 8], [cx + 2 + i * 10.5, cy + 2]], '#a17a45', 0.8, { o: 0.6 });
  at(k, 'cottage');
  if (k.tod !== 'night') k.blob(cx + 42, cy - 34, 6, 4, '#fbf6ea', { o: 0.75, sh: false, n: 7 });
  // sheep in the near field
  for (const [x, y] of [[36, hz + 74], [64, hz + 70], [92, hz + 78], [130, hz + 72]]) { k.blob(x, y, 9, 6, '#fbf6ea', { n: 9, lump: 0.16, so: 0.18 }); k.blob(x + 8, y - 2, 3.4, 3.8, '#3b2f2a', { n: 6, sh: false }); k.line([[x - 4, y + 5], [x - 4, y + 9]], '#3b2f2a', 1.2); k.line([[x + 4, y + 5], [x + 4, y + 9]], '#3b2f2a', 1.2); }
  at(k, 'sheep');
  // dry-stone wall with a five-bar gate (left of centre, so the feeder on the bracket hangs over open meadow)
  const wy = hz + 112, gx = 130;
  k.torn((x) => wy + 2 + Math.sin(x / 100) * 2, '#9cc47a', { jag: 1.2 });
  for (let row = 0; row < 3; row++) for (let x = -6 + row * 7; x < W + 8; x += 15) {
    if (x > gx + 2 && x < gx + 64) continue;
    k.blob(x, wy - 6 - row * 8, 8, 4.6, ['#b9b4a6', '#a5a091', '#c9c5b8'][(x + row) % 3 | 0], { n: 7, lump: 0.12, so: 0.16 });
  }
  k.rect(gx, wy - 34, 6, 36, '#7a5a44', { jit: 0.3 }); k.rect(gx + 62, wy - 34, 6, 36, '#7a5a44', { jit: 0.3 });
  for (let i = 0; i < 5; i++) k.rect(gx + 6, wy - 30 + i * 6.4, 56, 2.8, '#d9c49a', { jit: 0.3, so: 0.2 });
  k.line([[gx + 6, wy - 2], [gx + 62, wy - 30]], '#d9c49a', 2.8);
  at(k, 'wall');
  // meadow and wildflowers up to the porch, a lane from the gate
  k.torn((x) => wy + 20 + Math.sin(x / 120 + 2) * 4, '#8ab86c', { jag: 1.2 });
  k.cut([[gx + 8, wy + 2, 1], [gx + 60, wy + 2, 1], [gx + 86, wy + 40], [gx + 124, H + 8, 1], [gx - 24, H + 8, 1], [gx + 22, wy + 40]], '#d9c49a', { sh: false, jit: 1 });
  k.line([[gx + 34, wy + 6], [gx + 40, wy + 40], [gx + 52, H]], '#8ab86c', 3, { smooth: true, o: 0.7 });
  part(k, 'wildflowers', () => { for (let i = 0; i < 12; i++) { const x = 10 + i * 32 + k.rnd() * 12, y = wy + 28 + k.rnd() * 16; k.dot(x, y, 2.4, ['#d6402f', '#fbf6ea', '#c9a0d0', '#f2c14e'][i % 4]); } });
  at(k, 'meadow');
};

// ── rainforest lodge: a gorge full of layered canopy, a tall waterfall into a pool with lily pads,
//    tree ferns, hanging vines with bromeliads, heliconia and broad leaves either side of the porch
SCENE.rainforest_lodge = (k, R) => {
  const hz = R.hz;
  // misty far ridges
  k.torn((x) => hz - 34 + Math.sin(x / 50) * 16 + Math.sin(x / 19) * 3, '#a9d2c2', { jag: 1.3 });
  k.torn((x) => hz - 8 + Math.sin(x / 40 + 2) * 9, '#8cc0a8', { jag: 1.3 });
  // gorge walls and the waterfall between them
  k.cut([[-10, hz + 140, 1], [-10, hz - 4], [40, hz + 6], [96, hz + 2], [150, hz + 16], [170, hz + 30], [168, hz + 140, 1]], '#5c8f6e', { jit: 1.2 });
  k.cut([[W + 10, hz + 140, 1], [W + 10, hz - 10], [330, hz - 2], [270, hz + 8], [226, hz + 14], [206, hz + 30], [208, hz + 140, 1]], '#507f63', { jit: 1.2 });
  part(k, 'falls', () => {
    k.poly([[170, hz + 26], [206, hz + 26], [212, hz + 112], [164, hz + 112]], '#eef6f1', { jit: 1, so: 0.1 });
    for (const [x, d] of [[176, '8 5'], [184, '5 6'], [192, '9 4'], [200, '6 5']]) k.line([[x, hz + 30], [x + (x - 188) * 0.12, hz + 108]], '#bfe0dc', 1.4, { dash: d });
  });
  k.torn((x) => hz + 60 + Math.sin(x / 70 + 1) * 5, '#f2f6e8', { o: 0.28, rim: false, jag: 2, bottom: hz + 120 });
  // canopy crowns on the gorge walls (kept below the hanging toys)
  for (const [x, y, r, c] of [[20, hz + 40, 34, '#3f8f62'], [76, hz + 36, 30, '#4fa06a'], [126, hz + 52, 26, '#2f7453'], [252, hz + 48, 28, '#4fa06a'], [306, hz + 40, 32, '#3f8f62'], [368, hz + 38, 30, '#2f7453']]) {
    k.blob(x, y, r, r * 0.7, c, { lump: 0.14, n: 11 }); k.blob(x + r * 0.3, y - r * 0.3, r * 0.6, r * 0.4, mix(c, '#d3ecd3', 0.25), { lump: 0.14, n: 9, sh: false });
  }
  at(k, 'canopy');
  // tree ferns
  const treeFern = (x, base, h, s) => {
    k.line([[x, base], [x + 2, base - h]], '#6e5a44', 4 * s, { sh: true });
    for (const a of [-170, -140, -110, -70, -40, -10]) frond(k, x + 2, base - h, 40 * s, a, a < -90 ? '#3f8f62' : '#4fa06a', 0.35);
  };
  treeFern(104, hz + 128, 54, 0.9); treeFern(280, hz + 126, 46, 0.8);
  // the pool, with lily pads and a flowering one
  k.cut([[130, hz + 112, 1], [170, hz + 104], [220, hz + 106], [252, hz + 116, 1], [226, hz + 132], [160, hz + 134]], '#7fbcb4', { jit: 0.8 });
  k.cut([[140, hz + 114], [180, hz + 108], [236, hz + 114], [214, hz + 120], [156, hz + 122]], '#a6d6cc', { sh: false, jit: 0.6, o: 0.7 });
  at(k, 'pool');
  for (const [x, y, r] of [[150, hz + 124, 7], [168, hz + 128, 5], [228, hz + 122, 6], [208, hz + 128, 5]]) k.cut([[x, y, 1], [x + r * 0.9, y - r * 0.5], [x + r, y + r * 0.3], [x, y + r * 0.6], [x - r, y + r * 0.3], [x - r * 0.9, y - r * 0.5]], '#4fa06a', { jit: 0.3, so: 0.14 });
  k.blob(228, hz + 120, 3, 2.4, '#f3c3c6', { n: 6, sh: false });
  for (const [x, y, w, h, c] of [[132, hz + 118, 20, 12, '#6f7f78'], [250, hz + 120, 22, 13, '#5f6f68']]) rock(k, x, y, w, h, c);
  // hanging vines from the top corners, with a bromeliad on the left branch
  k.line([[-6, hz - 70], [30, hz - 66], [64, hz - 78]], '#6e5a44', 5, { smooth: true, sh: true });
  for (const [x0, y0, len] of [[14, hz - 68, 70], [40, hz - 68, 52], [380, hz - 70, 96], [356, hz - 70, 60]]) {
    const pts = []; for (let i = 0; i <= 6; i++) pts.push([x0 + Math.sin(i * 1.3) * 4, y0 + len * i / 6]);
    k.line(pts, '#2f7453', 1.4, { smooth: true });
    for (let i = 1; i <= 6; i++) leafCut(k, pts[i][0], pts[i][1], 9, i % 2 ? 30 : 150, i % 2 ? '#4fa06a' : '#3f8f62', null, 0.4, { sh: false });
  }
  for (const a of [-150, -120, -90, -60, -30]) leafCut(k, 50, hz - 72, 16, a, a % 60 ? '#5fa877' : '#3f8f62', null, 0.28, { so: 0.16 });
  k.blob(50, hz - 74, 3.6, 4, '#e9683f', { n: 6, sh: false });
  k.line([[W + 6, hz - 72], [356, hz - 70], [330, hz - 80]], '#6e5a44', 4, { smooth: true, sh: true });
  // the clearing up to the porch, heliconia and a fern
  k.torn((x) => hz + 132 + Math.sin(x / 110) * 4, '#4f9a6a', { jag: 1.2 });
  at(k, 'clearing');
  for (const [x, b] of [[60, hz + 182], [334, hz + 178]]) {
    k.line([[x, b], [x - 2, b - 50]], '#2f7453', 2.4);
    for (let i = 0; i < 5; i++) { const y = b - 48 + i * 9, s = i % 2 ? 1 : -1; k.cut([[x - 2, y + 4, 1], [x - 2 + s * 12, y - 2], [x - 2 + s * 15, y - 8, 1], [x - 2 + s * 4, y - 3]], i % 2 ? '#e9683f' : '#f2a03a', { sh: false, jit: 0.4 }); }
  }
  for (const [fx, fy] of [[118, hz + 160], [250, hz + 164]]) for (const a of [-160, -130, -100, -80, -50, -20]) frond(k, fx, fy, 30, a, a % 20 ? '#3f8f62' : '#5fa877', 0.3);
  for (const [bx, by] of [[176, hz + 168], [302, hz + 158]]) { for (const a of [-160, -130, -105, -75, -50, -20]) leafCut(k, bx, by, 18, a, '#7fb86a', null, 0.26, { so: 0.16 }); k.blob(bx, by - 6, 4, 6, '#d6477a', { n: 7 }); }
  k.torn((x) => hz + 172 + Math.sin(x / 90 + 2) * 4, '#438e5f', { jag: 1.2 });
  fireflies(k, 8, '#d8f6a0');
};

// ── outback station: a low horizon under a huge sky, a windmill and round tank in the middle,
//    a red-dirt track winding off, termite mounds, a wire stock fence and a ghost gum
SCENE.outback_station = (k, R) => {
  const hz = R.hz;
  // far range and a flat-topped hill
  k.torn((x) => hz - 10 + Math.sin(x / 70 + 1) * 5 + (x > 230 ? -Math.sin((x - 230) / 160 * Math.PI) * 18 : 0), '#c79aae', { jag: 1.1 });
  k.cut([[20, hz + 2, 1], [40, hz - 22, 1], [104, hz - 24, 1], [124, hz + 2, 1]], '#c97b5a', { smooth: false, jit: 0.8 });
  k.torn((x) => hz + Math.sin(x / 150) * 2, '#dd8a58', { jag: 1.1 });
  // windmill and its round corrugated tank, a proper size, centre-left
  const wx = 128, wy = hz - 86;
  k.line([[wx, wy], [wx - 18, hz + 30]], '#6b6a68', 2.2, { sh: true }); k.line([[wx, wy], [wx + 18, hz + 30]], '#6b6a68', 2.2, { sh: true });
  for (let i = 1; i <= 5; i++) { const y = wy + i * 19, w = i * 3.4; k.line([[wx - w, y], [wx + w, y]], '#6b6a68', 1.1); }
  for (let i = 0; i < 12; i++) { const a = (i * 30 + 10) * Math.PI / 180; k.cut([[wx + Math.cos(a) * 5, wy + Math.sin(a) * 5, 1], [wx + Math.cos(a - 0.17) * 26, wy + Math.sin(a - 0.17) * 26, 1], [wx + Math.cos(a + 0.17) * 26, wy + Math.sin(a + 0.17) * 26, 1]], i % 2 ? '#c9cfcc' : '#aab3b0', { smooth: false, sh: i % 3 === 0, jit: 0.4, so: 0.12 }); }
  k.dot(wx, wy, 3.4, '#6b6a68');
  k.poly([[wx + 6, wy - 2], [wx + 40, wy - 9], [wx + 40, wy + 8], [wx + 6, wy + 2]], '#c8553d', { jit: 0.5, so: 0.12 });
  const tank = k.pat('stripes', '#b9c0bd', '#9aa3a1', 5, 0);
  k.rect(150, hz + 2, 50, 28, tank, { jit: 0.4 }); k.poly([[148, hz + 2], [175, hz - 8], [202, hz + 2]], '#aab3b0', { jit: 0.4 });
  for (const [x, y, r] of [[160, hz + 14, 4], [188, hz + 22, 3]]) k.blob(x, y, r * 1.4, r, '#b9623a', { n: 7, sh: false, o: 0.45 });
  // red earth and the track winding off to the horizon
  k.torn((x) => hz + 28 + Math.sin(x / 120 + 2) * 3, '#d67c4b', { jag: 1.2 });
  k.cut([[268, hz + 26, 1], [276, hz + 26], [262, hz + 44], [226, hz + 66], [214, hz + 96], [232, hz + 130, 1], [168, hz + 130, 1], [186, hz + 96], [206, hz + 64], [252, hz + 42]], '#e6a878', { sh: false, jit: 1 });
  for (const dx of [-1, 1]) k.line([[262 + dx * 2, hz + 34], [222 + dx * 6, hz + 64], [200 + dx * 12, hz + 128]], '#c5683f', 1.4, { smooth: true, o: 0.6, dash: '6 4' });
  // termite mounds
  const mound = (x, y, h, w) => { k.cut([[x - w, y, 1], [x - w * 0.7, y - h * 0.4], [x - w * 0.5, y - h * 0.8], [x - w * 0.15, y - h], [x + w * 0.2, y - h * 0.86], [x + w * 0.4, y - h * 0.55], [x + w * 0.5, y - h * 0.62], [x + w * 0.75, y - h * 0.3], [x + w, y, 1]], '#c2733f', { jit: 0.8, so: 0.2 }); k.line([[x - w * 0.3, y - h * 0.7], [x - w * 0.2, y - h * 0.2]], '#a85d30', 1, { o: 0.6 }); };
  mound(296, hz + 48, 40, 12); mound(318, hz + 42, 24, 8); mound(120, hz + 70, 50, 15); mound(356, hz + 60, 30, 10);
  // ghost gum, white-trunked, at the far left edge
  const tr = '#f1e9d6';
  k.cut([[22, hz + 96, 1], [30, hz + 30], [24, hz - 20], [34, hz - 22], [42, hz + 26], [52, hz + 96, 1]], tr, { jit: 0.8 });
  k.line([[32, hz - 6], [60, hz - 34], [78, hz - 56]], tr, 5, { sh: true, smooth: true });
  k.line([[28, hz - 14], [8, hz - 40]], tr, 4, { sh: true, smooth: true });
  for (const [x, y] of [[38, hz + 20], [42, hz + 60]]) k.blob(x, y, 3, 5, '#cfc3ae', { sh: false, n: 6 });
  for (const [x, y, rx, ry, c] of [[34, hz - 52, 36, 16, '#8fa58a'], [80, hz - 64, 28, 13, '#a3b596'], [4, hz - 44, 24, 13, '#7f9a80'], [52, hz - 74, 22, 11, '#9cb08f']]) k.blob(x, y, rx, ry, c, { lump: 0.18, n: 11, so: 0.12 });
  // spinifex and saltbush
  for (const [x, y, s] of [[110, hz + 64, 1.1], [270, hz + 92, 1.2], [360, hz + 102, 1], [86, hz + 110, 1.2]]) { k.blob(x, y, 12 * s, 5 * s, '#d9b866', { lump: 0.2, so: 0.12 }); tuft(k, x - 4 * s, y - 2, s, '#b8963f'); tuft(k, x + 5 * s, y - 2, s, '#b8963f'); }
  at(k, 'mid');
  // wire stock fence with star pickets
  k.torn((x) => hz + 74 + Math.sin(x / 140 + 4) * 3, '#cf7145', { jag: 1.2 });
  const fy = hz + 76;
  for (let x = 6; x < W; x += 44) k.poly([[x, fy - 26], [x + 3, fy - 26], [x + 3.4, fy + 4], [x - 0.4, fy + 4]], x % 132 === 6 ? '#8a6a4a' : '#4a4f55', { jit: 0.3, so: 0.2 });
  for (const dy of [-22, -14, -6]) k.line([[-6, fy + dy], [W + 6, fy + dy + 1]], '#6b6a68', 0.8, { o: 0.8 });
  k.torn((x) => hz + 118 + Math.sin(x / 110 + 1) * 4, '#c5683f', { jag: 1.2 });
  k.cut([[208, fy + 4, 1], [230, fy + 4, 1], [252, hz + 120], [290, H + 8, 1], [140, H + 8, 1], [190, hz + 120]], '#e3a074', { sh: false, jit: 1 });
  for (const [x, y] of [[60, hz + 104], [300, hz + 110], [340, hz + 96]]) rock(k, x, y, 18, 9, '#a85d30');
  at(k, 'near');
};

// near ground for views without the porch (photo backgrounds): what grows beside the porch, lowered
function foreground(k, R) {
  const kind = R.porch.rail, cols = { baluster: '#5f8f55', rope: '#a6a46a', adobe: '#b8963f', lattice: '#5f8f55', bamboo: '#2f7453', wire: '#b8963f' };
  for (let i = 0; i < 9; i++) { const x = 20 + i * 44 + k.J(10), y = 420 + k.rnd() * 110; tuftTall(k, x, y, 0.9 + k.rnd() * 0.5, cols[kind]); }
  k.raw('<g transform="translate(0 140)">'); besideSeason(k, kind); k.raw('</g>');
}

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
  } else {                        // an old brass house number, screwed flat to the post (reads as hardware, not a badge)
    const cx = px + pw / 2, cy = y0 + 8;
    k.raw(`<g opacity=".92"><ellipse cx="${cx + 0.6}" cy="${cy + 1.2}" rx="5.6" ry="7.6" fill="#1f1820" opacity=".18"/>`
      + `<ellipse cx="${cx}" cy="${cy}" rx="5.4" ry="7.4" fill="${k.T('#b8975a')}" stroke="${k.T('#6e5530')}" stroke-width="1"/>`
      + `<circle cx="${cx}" cy="${cy - 5.2}" r=".8" fill="${k.T('#6e5530')}"/><circle cx="${cx}" cy="${cy + 5.2}" r=".8" fill="${k.T('#6e5530')}"/>`
      + `<path d="M${cx - 2.2} ${cy - 2.6}h4.2l-2.6 6" fill="none" stroke="${k.T('#4a3820')}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></g>`);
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

// what grows right beside the porch, seen through and over the railing
function beside(k, kind) {
  const b = FLOOR_Y - 4;
  if (kind === 'baluster') {        // hydrangeas
    for (const [x, y, r, c] of [[-4, 330, 22, '#8fb3dd'], [26, 318, 18, '#a9c3e6'], [52, 334, 16, '#c9a0d0'], [320, 326, 18, '#eba59c'], [342, 314, 16, '#f3c3c6'], [372, 330, 20, '#eba59c']]) {
      k.blob(x, y + 18, r * 1.1, r * 0.9, '#5f8f55', { lump: 0.15 });
      hydrangea(k, x, y, r * 0.8, c);
    }
  } else if (kind === 'rope') {     // salal and tall dune grass
    for (const [x, y, s] of [[8, b, 1.6], [34, b, 1.3], [326, b, 1.4], [372, b, 1.7]]) tuftTall(k, x, y - 40, s * 1.3, '#a6a46a');
    for (const [x, a] of [[20, -120], [20, -70], [44, -100], [352, -110], [362, -60]]) leafCut(k, x, 372, 22, a, '#4f7566', '#35594c', 0.42);
  } else if (kind === 'adobe') {    // agave and a prickly pear in bloom
    for (const a of [-160, -135, -110, -90, -70, -45, -20]) leafCut(k, 36, 342, 46 - Math.abs(a + 90) * 0.18, a, '#7fa08a', '#5f8070', 0.18);
    for (const [x, y, rx, ry] of [[340, 318, 14, 18], [360, 300, 11, 14], [322, 300, 10, 13]]) { k.blob(x, y, rx, ry, '#6fa070', { lump: 0.06, n: 9, so: 0.18 }); k.dot(x - 3, y - 2, 0.9, '#fbf6ea'); k.dot(x + 4, y + 4, 0.9, '#fbf6ea'); }
    part(k, 'pearBloom', () => { for (const [x, y] of [[358, 284], [326, 286], [342, 298]]) k.blob(x, y, 4, 4.4, '#f2c14e', { n: 7, sh: false }); });
  } else if (kind === 'lattice') {  // hollyhocks and foxgloves
    stalkFlower(k, 18, b, 120, '#eba59c', '#f2c14e', 4); stalkFlower(k, 44, b, 96, '#c9a0d0', '#fbf6ea', -3);
    stalkFlower(k, 330, b, 104, '#d6402f', '#f2c14e', -4); stalkFlower(k, 372, b, 128, '#f3c3c6', '#c8553d', 2);
  } else if (kind === 'bamboo') {   // big elephant-ear and banana leaves
    for (const [x, y, l, a, c] of [[-10, 380, 104, -58, '#3f8f62'], [0, 390, 84, -28, '#6fb86a'], [14, 390, 70, -92, '#8cc56e'], [400, 380, 104, -124, '#3f8f62'], [392, 392, 78, -154, '#6fb86a'], [376, 392, 64, -88, '#8cc56e']]) leafCut(k, x, y, l, a, c, mix(c, '#d3ecd3', 0.35), 0.34);
    for (const [x, y] of [[62, 312], [330, 304]]) { k.blob(x, y, 5, 4, '#d6477a', { n: 7 }); k.dot(x, y, 1.6, '#f2c14e'); }
  } else if (kind === 'wire') {     // saltbush and a stray rusty drum
    for (const [x, y, r] of [[10, 348, 26], [40, 356, 20], [350, 350, 24], [380, 340, 22]]) { k.blob(x, y, r, r * 0.7, '#9aa88a', { lump: 0.2, n: 11 }); k.blob(x + 4, y - 6, r * 0.6, r * 0.4, '#b6c2a6', { lump: 0.2, n: 9, sh: false }); }
  }
}

// the railing; its top is always at RAIL_Y, where birds can stand
function railing(k, kind, paint, paintD, paintL) {
  const top = (col = paint) => {
    k.poly([[-8, RAIL_Y], [W + 8, RAIL_Y - 1], [W + 8, RAIL_Y + 10], [-8, RAIL_Y + 11]], col, { jit: 0.6, so: 0.2 });
    k.line([[-8, RAIL_Y + 2.4], [W + 8, RAIL_Y + 1.6]], '#fffaf0', 1.2, { o: 0.35, raw: true });
  };
  const bottom = (col = paint) => k.poly([[-8, FLOOR_Y - 13], [W + 8, FLOOR_Y - 13], [W + 8, FLOOR_Y - 5], [-8, FLOOR_Y - 5]], col, { jit: 0.6 });
  if (kind === 'rope') {
    // driftwood posts, a bleached log on top, two rope swags
    const posts = [10, 112, 214, 316], drift = '#b9ad9a', driftD = '#8f846f';
    for (const x of posts) { k.poly([[x - 6, RAIL_Y + 4], [x + 6, RAIL_Y + 4], [x + 7, FLOOR_Y], [x - 7, FLOOR_Y]], drift, { jit: 0.6, so: 0.22 }); k.line([[x - 2, RAIL_Y + 12], [x - 1, FLOOR_Y - 6]], driftD, 0.9, { o: 0.6 }); }
    for (const dy of [26, 56]) for (let i = 0; i < posts.length; i++) {
      const x0 = posts[i] + 6, x1 = (posts[i + 1] ?? W + 30) - 6, y = RAIL_Y + dy;
      const pts = [[x0, y], [(x0 + x1) / 2, y + 12], [x1, y]];
      k.line(pts, '#d8c39a', 3.4, { smooth: true, sh: true }); k.line(pts, '#a9865a', 3.4, { smooth: true, dash: '1.4 2.4', cap: 'butt' });
    }
    top(drift); k.line([[30, RAIL_Y + 5], [140, RAIL_Y + 4.6]], driftD, 0.8, { o: 0.5 }); k.line([[220, RAIL_Y + 6], [330, RAIL_Y + 5]], driftD, 0.8, { o: 0.5 });
  } else if (kind === 'adobe') {
    // a plastered half wall with a terracotta tile cap and little breeze holes
    const stucco = '#e8bd94';
    k.poly([[-8, RAIL_Y + 6], [W + 8, RAIL_Y + 5], [W + 8, FLOOR_Y + 2], [-8, FLOOR_Y + 2]], stucco, { jit: 0.8, so: 0.2 });
    for (let i = 0; i < 14; i++) k.blob(k.rnd() * W, RAIL_Y + 18 + k.rnd() * 60, 8 + k.rnd() * 10, 3 + k.rnd() * 3, mix(stucco, '#c98a5c', 0.35), { sh: false, o: 0.45, n: 8 });
    for (const x of [60, 150, 240]) { k.cut([[x, RAIL_Y + 66, 1], [x, RAIL_Y + 36], [x + 8, RAIL_Y + 28], [x + 16, RAIL_Y + 36], [x + 16, RAIL_Y + 66, 1]], '#8a4a33', { jit: 0.3, sh: false }); k.dot(x + 8, RAIL_Y + 60, 4, '#3f8f62'); }
    for (let x = -8; x < W + 8; x += 13) k.blob(x + 6.5, RAIL_Y + 4, 7.2, 5.6, (x / 13 | 0) % 2 ? '#c8603f' : '#b5502f', { n: 9, lump: 0.04, so: 0.2 });
    k.line([[-8, RAIL_Y - 0.6], [W + 8, RAIL_Y - 1.2]], '#d4744e', 2.4);
  } else if (kind === 'lattice') {
    bottom();
    for (let x = -100; x < W + 10; x += 22) {
      k.line([[x, FLOOR_Y - 9], [x + 84, RAIL_Y + 6]], paintD, 3.4, { cap: 'butt', sh: true });
      k.line([[x + 84, FLOOR_Y - 9], [x, RAIL_Y + 6]], paint, 3.4, { cap: 'butt' });
    }
    for (const x of [12, 130, 248]) k.poly([[x - 4, RAIL_Y + 6], [x + 4, RAIL_Y + 6], [x + 4, FLOOR_Y - 6], [x - 4, FLOOR_Y - 6]], paint, { jit: 0.4, so: 0.18 });
    top();
  } else if (kind === 'bamboo') {
    const cane = '#c9a868', caneD = '#9a7a3e';
    for (const x of [12, 98, 184, 270]) { k.poly([[x - 5, RAIL_Y + 4], [x + 5, RAIL_Y + 4], [x + 5.4, FLOOR_Y], [x - 5.4, FLOOR_Y]], cane, { jit: 0.4, so: 0.22 }); for (const y of [RAIL_Y + 30, RAIL_Y + 62]) k.line([[x - 5, y], [x + 5, y + 0.4]], caneD, 1.6); }
    for (const [y, w] of [[RAIL_Y + 36, 6.4], [RAIL_Y + 58, 6.4]]) {
      k.poly([[-8, y], [W + 8, y - 0.6], [W + 8, y + w], [-8, y + w + 0.4]], cane, { jit: 0.4, so: 0.2 });
      for (let x = 46; x < W; x += 86) k.line([[x, y], [x + 0.4, y + w]], caneD, 1.4);
    }
    top(cane);
    for (let x = 40; x < W; x += 86) k.line([[x, RAIL_Y], [x + 0.4, RAIL_Y + 10]], caneD, 1.6);
    for (const x of [12, 98, 184, 270]) for (const y of [RAIL_Y + 39, RAIL_Y + 61]) { k.line([[x - 6, y - 4], [x + 6, y + 4]], '#6e5a44', 1.2); k.line([[x - 6, y + 4], [x + 6, y - 4]], '#6e5a44', 1.2); }
  } else if (kind === 'wire') {
    const timber = '#a89478', timberD = '#7a6a56';
    for (const x of [10, 120, 230]) { k.poly([[x - 5, RAIL_Y + 4], [x + 5, RAIL_Y + 4], [x + 5.6, FLOOR_Y], [x - 5.6, FLOOR_Y]], timber, { jit: 0.7, so: 0.22 }); k.line([[x - 1, RAIL_Y + 14], [x + 1, FLOOR_Y - 8]], timberD, 0.8, { o: 0.6 }); }
    for (const dy of [26, 46, 66]) k.line([[-8, RAIL_Y + dy], [W / 2, RAIL_Y + dy + 2], [W + 8, RAIL_Y + dy]], '#4a4f55', 1.1, { smooth: true });
    bottom(timber); top(timber);
    k.line([[20, RAIL_Y + 4], [110, RAIL_Y + 3.4]], timberD, 0.8, { o: 0.5 });
  } else {
    // turned balusters
    for (let x = 12; x < W; x += 30.5) {
      k.poly([[x, RAIL_Y + 6], [x + 7, RAIL_Y + 6], [x + 7.4, FLOOR_Y - 6], [x - 0.4, FLOOR_Y - 6]], paintD, { jit: 0.5, so: 0.12 });
      k.blob(x + 3.6, RAIL_Y + 30, 5.4, 4, paintD, { n: 8, sh: false }); k.blob(x + 3.6, FLOOR_Y - 26, 5, 3.6, paintD, { n: 8, sh: false });
    }
    bottom(); top();
  }
  void paintL;
}

// a braided rag rug on the boards between the back and front rows: a depth cue and a bit of home
function rug(k, cols) {
  const cx = 194, cy = 494, rx = 118, ry = 22;
  cols = cols.map((c) => mix(c, '#e6d6bc', 0.38));
  k.raw(`<ellipse cx="${cx + 2}" cy="${cy + 3}" rx="${rx + 2}" ry="${ry + 2}" fill="#1f1820" opacity=".18"/>`);
  for (let i = 0; i < 4; i++) {
    const t = 1 - i * 0.22;
    k.blob(cx, cy, rx * t, ry * t, cols[i % cols.length], { lump: 0.015, n: 18, sh: false });
    const pts = []; for (let j = 0; j <= 40; j++) { const a = j / 40 * Math.PI * 2; pts.push([cx + Math.cos(a) * rx * (t - 0.09), cy + Math.sin(a) * ry * (t - 0.09)]); }
    k.line(pts, mix(cols[i % cols.length], '#3b2f2a', 0.25), 1, { dash: '2.4 2.6', o: 0.55 });
  }
}

// ───────────────────────── holiday decorations ─────────────────────────
// The porch dressed for a holiday (js/data/holidays.js decides which one, by the phone's date). Decorations are drawn
// with a kit of their own, so they never shift where anything of the porch itself lands, and they stay small: the beam,
// the corner post above the feeder bracket and the face of the railing, never the railing top where birds stand.
//   Christmas: a strand of coloured bulbs along the beam (glowing at dusk and night, coloured glass by day) in place of
//   the warm porch lights, a wreath on the corner post and swags of greenery with bows along the railing; each home
//   dresses it its own way (XMAS below): holly in England, a red chile wreath and paper-bag luminarias on the Desert
//   Canyon porch, poinsettias and broad leaves at the lodge, a gum-leaf wreath and gold tinsel for an Outback summer.
const XMAS = {
  eastern_backyard: { garland: 'fir', wreath: 'fir', bulbs: 'c9' },
  pacific_coast: { garland: 'fir', wreath: 'cone', bulbs: 'c9' },
  desert_canyon: { garland: 'fir', wreath: 'chile', luminarias: true, bulbs: 'c9' },
  english_hedgerow: { garland: 'holly', wreath: 'holly', bulbs: 'fairy' },     // warm-white fairy lights
  rainforest_lodge: { garland: 'leaf', wreath: 'poinsettia', bulbs: 'mini' },   // small round bulbs in every colour
  outback_station: { garland: 'tinsel', wreath: 'gum', bulbs: 'festoon' },   // big round festoon bulbs for a summer verandah
};
// what each holiday draws: Christmas is dressed per home (XMAS); floor(dk, rid) and frame(dk, rid, lit, year) -> true when
// the holiday's own lights take the place of the warm porch lights
const CHRISTMAS = {
  homes: XMAS,
  floor: (dk, rid) => { const a = XMAS[rid]; if (a.garland) xmasGarland(dk, a.garland, REGION[rid]?.porch.rail); if (a.luminarias) luminarias(dk, dk.lit); },
  frame: (dk, rid, lit) => { const a = XMAS[rid]; xmasBulbs(dk, lit, a.bulbs); xmasWreath(dk, a.wreath); return true; },
};
const XMAS_BULBS = ['#d8402f', '#3f9a5a', '#3f6fc8', '#f2b632', '#e8743a'];
const RIBBON = '#c8322a', RIBBON_D = '#8f1f1c';
const FIRS = ['#2f5a3c', '#3c6c47', '#4e8257'];

/** a decoration layer drawn in its own kit and pasted into the porch kit (own random stream, own ids) */
function decorLayer(k, name, fn) {
  // at night decorations take only about half the night's grade (the dusk mood), so they keep their colour by the lights
  const dk = kit(`${k.rid}:holiday:${name}`, k.tod === 'night' ? 'dusk' : k.tod, k.season, k.rid, { stainAt: 0.5, grade: false });
  dk.tod = k.tod;
  fn(dk);
  const o = dk.out();
  k.raw((o.defs ? `<defs>${o.defs}</defs>` : '') + o.body);
}

/** a ribbon bow, knot at (x, y) */
function bow(k, x, y, s = 1, col = RIBBON) {
  const d = mix(col, '#2a1416', 0.3);
  for (const side of [-1, 1]) k.cut([[x, y + 0.6 * s, 1], [x + side * 3 * s, y + 7.4 * s], [x + side * 2.2 * s, y + 9.6 * s, 1], [x + side * 3.6 * s, y + 8.2 * s], [x + side * 5 * s, y + 10 * s, 1], [x + side * 1.2 * s, y + 0.8 * s, 1]], d, { smooth: false, jit: 0.15, so: 0.18, sx: 0.8, sy: 1.2 });
  for (const side of [-1, 1]) k.cut([[x, y, 1], [x + side * 4 * s, y - 3.6 * s], [x + side * 6.4 * s, y - 2 * s], [x + side * 6 * s, y + 1.8 * s], [x + side * 3 * s, y + 2.4 * s], [x, y + 0.4 * s, 1]], col, { jit: 0.15, so: 0.18, sx: 0.8, sy: 1.2 });
  for (const side of [-1, 1]) k.line([[x + side * 1.6 * s, y - 0.2 * s], [x + side * 4.4 * s, y - 1.4 * s]], d, 0.7 * s, { o: 0.7 });
  k.blob(x, y + 0.2 * s, 1.8 * s, 1.6 * s, d, { n: 6, sh: false, lump: 0.05 });
}
/** a fir sprig of a few needles, pointing along ang (degrees) */
function needles(k, x, y, ang, len, col) {
  for (const d of [-26, 0, 26]) leafCut(k, x, y, len * (d ? 0.8 : 1), ang + d + k.J(8), col, null, 0.2, { sh: false, jit: 0.2 });
}
/** a spiky holly leaf */
function hollyLeaf(k, x, y, len, ang, col) {
  const r = ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), w = len * 0.26;
  const P = (t, u) => [x + c * len * t - s * w * u, y + s * len * t + c * w * u, 1];
  k.cut([P(0, 0), P(0.18, 0.7), P(0.3, 1.25), P(0.42, 0.75), P(0.58, 1.2), P(0.7, 0.7), P(0.84, 1), P(1, 0), P(0.84, -1), P(0.7, -0.7), P(0.58, -1.2), P(0.42, -0.75), P(0.3, -1.25), P(0.18, -0.7)], col, { smooth: false, jit: 0.15, so: 0.16, sx: 0.8, sy: 1.2 });
  k.line([P(0.04, 0), P(0.92, 0)], mix(col, '#e8f0c8', 0.35), 0.6, { o: 0.8 });
  k.line([P(0.25, 0.35), P(0.6, 0.45)], '#f4fbe8', 0.7, { o: 0.45 });   // a glossy shine
}
function berries(k, x, y, s = 1, col = '#d23a2e') {
  for (const [dx, dy] of [[-1.6, 0.4], [1.5, 0.6], [0, -1.3]]) { k.dot(x + dx * s, y + dy * s, 1.6 * s, mix(col, '#3a1010', 0.25)); k.dot(x + dx * s - 0.2, y + dy * s - 0.2, 1.3 * s, col); k.dot(x + dx * s - 0.6 * s, y + dy * s - 0.6 * s, 0.45 * s, '#fff4ea', { o: 0.8 }); }
}
function chilePod(k, x, y, ang, len, col) {
  const r = ang * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), w = len * 0.2;
  const P = (t, u) => [x + c * len * t - s * w * u, y + s * len * t + c * w * u];
  k.cut([[...P(0, 0), 1], P(0.1, 1), P(0.5, 0.9), P(0.85, 0.4), [...P(1, 0.15), 1], P(0.8, -0.3), P(0.45, -0.85), P(0.1, -1)], col, { jit: 0.15, so: 0.18, sx: 0.8, sy: 1.2 });
  k.line([P(0.18, -0.4), P(0.62, -0.32)], '#ffd9c8', 0.6, { o: 0.55 });
  k.line([P(-0.12, 0), P(0.04, 0)], '#4f7a3a', 1.3);
}
function poinsettia(k, x, y, r) {
  for (let i = 0; i < 6; i++) leafCut(k, x, y, r, i * 60 + 15 + k.J(6), i % 2 ? '#b8282a' : '#d8362e', '#8f1f1c', 0.34, { jit: 0.2, so: 0.16, sx: 0.6, sy: 1 });
  for (let i = 0; i < 5; i++) leafCut(k, x, y, r * 0.62, i * 72 + 45, '#e5483a', null, 0.34, { sh: false, jit: 0.15 });
  for (const [dx, dy] of [[-0.9, 0], [0.9, 0.2], [0, -0.9], [0, 0.9]]) k.dot(x + dx, y + dy, 0.9, '#f2c14e');
}
function bauble(k, x, y, r, col) {
  k.dot(x + 0.8, y + 1.2, r, '#1f1820', { o: 0.18 });
  k.dot(x, y, r, col);
  k.dot(x - r * 0.35, y - r * 0.35, r * 0.32, '#fffbea', { o: 0.85 });
  k.raw(`<rect x="${f(x - r * 0.35)}" y="${f(y - r - 1.2)}" width="${f(r * 0.7)}" height="1.6" rx=".4" fill="${k.T('#c9a24a')}"/>`);
}

/** coloured Christmas bulbs, pinned along the face of the beam in the same shallow swags as the porch lights */
const STRAND = { eastern_backyard: [6, 9, 0], pacific_coast: [5, 10, 2], desert_canyon: [7, 7, 3], english_hedgerow: [6, 8, 0], rainforest_lodge: [8, 7, 1], outback_station: [5, 9, 0] };
function xmasBulbs(k, lit, style = 'c9') {
  // each home hangs its strand its own way: how many swags, how deep, which colour leads
  const [swags, sag, lead] = STRAND[k.rid] || STRAND.eastern_backyard;
  const pts = [], n = 36, x0 = 12, x1 = POST_X - 1;
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + t * (x1 - x0); pts.push([x, 24 + Math.abs(Math.sin(t * Math.PI * swags)) * sag]); }
  k.line(pts, '#24382a', 1.1, { raw: true, smooth: true });
  const night = k.tod === 'night', on = [];
  if (style === 'fairy') {   // many small warm-white lights, close together
    pts.forEach(([x, y], i) => { if (i && i < n) on.push([x, y, i % 3 ? '#fff1c4' : '#ffd98a']); });
    on.forEach(([x, y, c], i) => {
      if (lit) { k.raw(`<g class="hol-tw" style="animation-delay:-${f((i * 1.37) % 4.1)}s;animation-duration:${f(3.2 + ((i * 7) % 5) * 0.45)}s">`); k.glow(x, y + 3, night ? 9 : 7, '#ffe6a0', night ? 0.75 : 0.55); }
      k.dot(x, y + 3, 1.9, lit ? '#fffbe8' : k.T('#f4ecd4'), { raw: true });
      k.dot(x - 0.5, y + 2.5, 0.6, '#ffffff', { raw: true, o: 0.8 });
      if (lit) k.raw('</g>');
    });
    return;
  }
  if (style === 'festoon') {   // big round bulbs, soft colours, hanging on short drops
    pts.forEach(([x, y], i) => { if (i && i < n && i % 3 === 0) on.push([x, y, ['#ffd27a', '#ff9a7a', '#a8d8a0', '#9ac0ff', '#fff0b0'][(i / 3) % 5]]); });
    on.forEach(([x, y, c], i) => {
      if (lit) { k.raw(`<g class="hol-tw" style="animation-delay:-${f((i * 1.37) % 4.1)}s;animation-duration:${f(3.6 + ((i * 7) % 5) * 0.5)}s">`); k.glow(x, y + 8, night ? 17 : 13, c, night ? 0.75 : 0.55); }
      k.raw(`<rect x="${f(x - 1.4)}" y="${f(y)}" width="2.8" height="3.4" rx=".5" fill="${k.T('#2a2a28')}"/>`);
      k.dot(x, y + 8, 4.4, lit ? mix(c, '#fff8e0', 0.4) : k.T(mix(c, '#f6eedc', 0.35)), { raw: true });
      k.dot(x - 1.4, y + 6.6, 1.2, '#ffffff', { raw: true, o: lit ? 0.9 : 0.7 });
      if (lit) k.raw('</g>');
    });
    return;
  }
    if (style === 'mini') {   // small round bulbs in every colour, close together
    pts.forEach(([x, y], i) => { if (i && i < n) on.push([x, y, ['#ff6a5a', '#ffd25a', '#6ad08a', '#6aa8ff', '#ff8ad0'][i % 5]]); });
    on.forEach(([x, y, c], i) => {
      if (lit) { k.raw(`<g class="hol-tw" style="animation-delay:-${f((i * 1.37) % 4.1)}s;animation-duration:${f(3 + ((i * 7) % 5) * 0.4)}s">`); k.glow(x, y + 3.6, night ? 10 : 8, c, night ? 0.75 : 0.55); }
      k.dot(x, y + 3.6, 2.3, lit ? mix(c, '#fff8e0', 0.35) : k.T(c), { raw: true });
      k.dot(x - 0.6, y + 3, 0.7, '#ffffff', { raw: true, o: 0.8 });
      if (lit) k.raw('</g>');
    });
    return;
  }
  pts.forEach(([x, y], i) => { if (i && i < n && !(i % 2)) on.push([x, y, XMAS_BULBS[(i / 2 + lead) % XMAS_BULBS.length]]); });
  // lit, each bulb (its glow and glass) is a group of its own that the porch's CSS slowly twinkles (.hol-tw), out of step
  on.forEach(([x, y, c], i) => {
    if (lit) { k.raw(`<g class="hol-tw" style="animation-delay:-${f((i * 1.37) % 4.1)}s;animation-duration:${f(3.2 + ((i * 7) % 5) * 0.45)}s">`); k.glow(x, y + 7, night ? 15 : 11, c, night ? 0.75 : 0.55); }
    const fill = lit ? mix(c, '#fff4d6', night ? 0.42 : 0.3) : k.T(c);
    k.raw(`<rect x="${f(x - 1.6)}" y="${f(y)}" width="3.2" height="2.8" rx=".6" fill="${k.T('#2a4430')}"/>`
      + `<path d="M${f(x - 2.9)} ${f(y + 4.6)}C${f(x - 3.6)} ${f(y + 7.6)} ${f(x - 1.4)} ${f(y + 10.2)} ${f(x)} ${f(y + 11)}C${f(x + 1.4)} ${f(y + 10.2)} ${f(x + 3.6)} ${f(y + 7.6)} ${f(x + 2.9)} ${f(y + 4.6)}C${f(x + 2.4)} ${f(y + 2.4)} ${f(x - 2.4)} ${f(y + 2.4)} ${f(x - 2.9)} ${f(y + 4.6)}Z" fill="${fill}" stroke="${lit ? 'none' : k.T('#f6eedc')}" stroke-width=".8" paint-order="stroke"/>`
      + `<ellipse cx="${f(x - 1)}" cy="${f(y + 5.4)}" rx=".9" ry="1.7" fill="#fffbe8" opacity="${lit ? 0.9 : 0.65}"/>` + (lit ? '</g>' : ''));
  });
}

/** the wreath on the corner post, between the beam brace and the feeder bracket */
function xmasWreath(k, kind) {
  const cx = POST_X + POST_W / 2, cy = 117, R = 14.5;
  // a ribbon loop up to a nail in the post
  k.line([[cx - 3, cy - R + 2], [cx, cy - 29], [cx + 3, cy - R + 2]], RIBBON, 1.1, { sh: true });
  k.dot(cx, cy - 29, 1.4, '#4a3a30');
  // a soft drop shadow round the whole ring, as the porch's other cut pieces have
  k.raw(`<circle cx="${f(cx + 1.6)}" cy="${f(cy + 2.4)}" r="${R}" fill="none" stroke="#1f1820" stroke-width="13" opacity=".2"/>`);
  const ring = (col, wd) => k.raw(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${k.T(col)}" stroke-width="${wd}"/>`);
  const around = (count, fn) => { for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2 + k.J(0.06), rr = R + k.J(2); fn(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, a * 180 / Math.PI, i); } };
  const atAng = (a, r = R) => [cx + Math.cos(a * Math.PI / 180) * r, cy + Math.sin(a * Math.PI / 180) * r];
  if (kind === 'chile') {
    // a New Mexico chile wreath: fat red pods all pointing the same way round the ring, green stems showing
    ring('#2f5a3c', 11);
    around(16, (x, y, a, i) => chilePod(k, x, y, a + 78, 12, ['#c8402f', '#a2301f', '#d24a32'][i % 3]));
  } else if (kind === 'gum') {
    // long sickle-shaped gum leaves, blue-green, a few gumnuts and gold baubles for an Australian summer Christmas
    ring('#2f5446', 8);
    around(22, (x, y, a, i) => { const ang = a + 90 + (i % 2 ? 24 : -16); const c = ['#3f6a5a', '#4f7d6a', '#5e8c7a'][i % 3]; leafCut(k, x, y, 11, ang, c, mix(c, '#d8e6dc', 0.4), 0.2, { jit: 0.15, so: 0.16, sx: 0.6, sy: 1 }); });
    for (const a of [205, 330, 80]) { const [x, y] = atAng(a); bauble(k, x, y, 4.4, ['#e0b23a', '#c8322a', '#3f6fc8'][a % 3]); }
    for (const a of [255, 25, 140]) { const [x, y] = atAng(a, R + 1); for (const d of [-1.6, 1.6]) { k.dot(x + d, y, 1.7, '#7a5a3a'); k.dot(x + d, y - 0.5, 0.6, '#c9a878'); } }
  } else {
    ring('#2a4f36', 8);
    around(32, (x, y, a, i) => needles(k, x, y, a + 90 + (i % 2 ? 40 : -40) + 180 * (i % 3 === 0), 7, FIRS[i % 3]));
    if (kind === 'holly') {
      around(11, (x, y, a, i) => hollyLeaf(k, x, y, 11, a + (i % 2 ? 120 : 60), i % 2 ? '#2f6a3e' : '#45874f'));
      for (const a of [215, 285, 345, 40, 120]) { const [x, y] = atAng(a); berries(k, x, y, 1.1); }
    } else if (kind === 'poinsettia') {
      for (const a of [205, 330, 75]) { const [x, y] = atAng(a); poinsettia(k, x, y, 7.6); }
    } else if (kind === 'cone') {
      // Douglas-fir and pine cones, tan with dark scale rows
      for (const a of [200, 255, 330, 30]) {
        const [x, y] = atAng(a), rot = a + 90;
        k.raw(`<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">`);
        k.blob(x, y, 3.4, 4.8, '#9a6a3e', { n: 9, so: 0.2, lump: 0.05 });
        for (const dy of [-2.6, -0.8, 1, 2.8]) k.line([[x - 2.8 + Math.abs(dy) * 0.3, y + dy], [x, y + dy + 1.1], [x + 2.8 - Math.abs(dy) * 0.3, y + dy]], '#5a3a22', 0.7);
        k.raw('</g>');
      }
      for (const a of [290, 90, 150]) { const [x, y] = atAng(a); berries(k, x, y, 0.95); }
    } else for (const a of [215, 300, 25, 130]) { const [x, y] = atAng(a); berries(k, x, y, 1); }
  }
  // after dark a few tiny warm lights wound through the wreath catch the eye (they twinkle with the strand)
  if (k.lit) [250, 315, 20, 160, 200].forEach((a, i) => {
    const [x, y] = atAng(a, R + (i % 2 ? 2 : -2));
    k.raw(`<g class="hol-tw" style="animation-delay:-${f(i * 0.9)}s;animation-duration:${f(3.4 + i * 0.3)}s">`);
    k.glow(x, y, k.tod === 'night' ? 7 : 5.5, '#ffe6a0', 0.8); k.dot(x, y, 1.3, '#fffbe8', { raw: true });
    k.raw('</g>');
  });
  bow(k, cx, cy + R + 1, 1.2);
}

/** swags along the face of the railing's top bar, pinned with bows; birds still stand on the bar */
const GARLAND_PINS = { rope: [10, 112, 214, 316, 418], bamboo: [12, 98, 184, 270, 356], wire: [-40, 10, 120, 230, 340, 450] };
function xmasGarland(k, kind, rail) {
  const pins = GARLAND_PINS[rail] || [4, 68, 132, 196, 260, 324, 388], y0 = RAIL_Y + 6, sag = GARLAND_PINS[rail] ? 13 : 10;
  const swag = (x0, x1) => { const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24; p.push([x0 + (x1 - x0) * t, y0 + sag * 4 * t * (1 - t)]); } return p; };
  for (let s = 0; s < pins.length - 1; s++) {
    const pts = swag(pins[s], pins[s + 1]);
    if (kind === 'tinsel') {
      k.line(pts, '#9a6f16', 5.6, { smooth: true, sh: true });
      // twisted tinsel: short gold strands crossing the rope one way then the other, with bright glints
      for (let j = 0; j < 70; j++) {   // loose, fluffy strands: jagged, offset, dark and light gold
        const t = j / 70, i = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), u = t * (pts.length - 1) - i;
        const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u;
        const a = k.rnd() * Math.PI, l = 2.2 + k.rnd() * 2.4;
        k.line([[x - Math.cos(a) * l, y - Math.sin(a) * l], [x + Math.cos(a) * l, y + Math.sin(a) * l]], ['#c99a2a', '#e8c25a', '#f6dc86'][j % 3], 0.9 + k.rnd() * 0.6, { cap: 'round' });
        if (j % 5 === 2) k.dot(x + k.J(2), y + k.J(2), 0.8, '#fffbe0');
      }
      const [mx, my] = pts[12];
      k.line([[mx, my + 2], [mx, my + 7]], '#8a7a5a', 0.7);
      bauble(k, mx, my + 11.5, 4.8, ['#c8322a', '#3f6fc8', '#e0b23a', '#3f9a5a'][s % 4]);
      for (const q of [5, 19]) { const [bx, by] = pts[q]; k.line([[bx, by + 2], [bx, by + 4.5]], '#8a7a5a', 0.6); bauble(k, bx, by + 7.4, 3, ['#e0b23a', '#c8322a', '#3f9a5a', '#3f6fc8'][(s + q) % 4]); }
      continue;
    }
    k.line(pts, kind === 'leaf' ? '#2f6a44' : '#24452f', 4.6, { smooth: true, sh: true });
    pts.forEach(([x, y], i) => {
      if (kind === 'leaf') {
        if (i % 2 === 0) for (const side of [-1, 1]) leafCut(k, x, y, 8, (side < 0 ? 200 : -20) + k.J(40), ['#3f8f62', '#6fb86a', '#2f7453'][(i + (side > 0)) % 3], null, 0.42, { sh: false, jit: 0.2 });
      } else if (kind === 'holly') {
        // holly and nothing else: spiky dark leaves both ways along the rope, berries in clusters
        if (i % 2 === 0) hollyLeaf(k, x, y + k.J(1), 9.4, (i % 4 ? 200 : -20) + k.J(25), i % 4 ? '#2f6a3e' : '#45874f');
        if (i % 6 === 3) berries(k, x, y + 0.6, 1);
      } else {
        needles(k, x, y + k.J(1.4), 90 + k.J(160), 5, FIRS[(i + s) % 3]);
        if (i % 8 === 4) berries(k, x, y + 1, 0.8);
      }
    });
    if (kind === 'leaf') { const [mx, my] = pts[12]; poinsettia(k, mx, my + 2, 8); }   // a real poinsettia at each low point
  }
  for (const x of pins.slice(1, -1)) bow(k, x, y0 - 1, 0.9, kind === 'tinsel' ? '#c8322a' : RIBBON);
}

/** paper-bag luminarias set along the foot of the wall: a candle in sand inside each, glowing after dark */
function luminarias(k, lit) {
  const night = k.tod === 'night';
  for (const x of [30, 150, 244, 334]) {
    const b = FLOOR_Y + 13, w = 13, h = 17;
    if (lit) k.glow(x, b - h * 0.5, night ? 26 : 19, '#ffbf66', night ? 0.6 : 0.45);
    k.raw(`<ellipse cx="${f(x + 1.4)}" cy="${f(b + 0.8)}" rx="${f(w * 0.66)}" ry="2" fill="#1f1820" opacity=".24"/>`);
    const bag = lit ? mix('#f6dca0', '#ffecb8', night ? 0.5 : 0.3) : '#d9bb8c', cuff = lit ? mix(bag, '#fff6d8', 0.4) : '#ecd8b0';
    k.poly([[x - w / 2, b], [x + w / 2, b], [x + w / 2 - 0.5, b - h], [x - w / 2 + 0.5, b - h]], bag, { raw: lit, jit: 0.25, so: 0.18, sx: 1.2, sy: 1 });
    // the folded-down top, cut in a zigzag
    const zz = [[x - w / 2 + 0.5, b - h], [x + w / 2 - 0.5, b - h]];
    for (let i = 0, n = 5; i <= n; i++) zz.push([x + w / 2 - 0.5 - (i / n) * (w - 1), b - h + (i % 2 ? 3 : 4.6)]);
    k.poly(zz, cuff, { raw: lit, jit: 0.1, so: 0.12, sx: 0, sy: 0.8 });
    k.line([[x - w / 2 + 2, b - 1.2], [x + w / 2 - 2, b - 1.2]], lit ? '#e8b060' : '#c9b08a', 1.4, { raw: lit, o: 0.55 });   // sand weighing it down
    if (lit) { k.raw(`<ellipse cx="${f(x)}" cy="${f(b - 5)}" rx="${f(w * 0.3)}" ry="4" fill="#fff3c4" opacity=".75"/>`); k.dot(x, b - 5.6, 1.1, '#ffffff', { raw: true, o: 0.9 }); }
    else { const sy = b - 7.4, st = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.2 : 2.8, a = -Math.PI / 2 + i * Math.PI / 5; st.push(`${f(x + Math.cos(a) * r)} ${f(sy + Math.sin(a) * r)}`); } k.raw(`<path d="M${st.join('L')}Z" fill="${k.T('#8a6a44')}" opacity=".55"/>`); }   // a star punched in the paper
  }
}

// New Year (December 27 to January 1), in silver and gold with a little sparkle (Monti: "Let's go with a silver and gold
// look like sparkles. Keep hanging items simple and make sure it all focuses on the 2027 banner. Keep some white string
// lights involved."). The same at every home:
//   the beam: white string lights in small scallops along its face (glowing at dusk and night), a gold and a silver
//     tissue pom-pom holding up the year banner (black swallowtail flags with a sheen, big gold digits, a fringe of
//     gold glitter), gold and white glints clustered round it, and a pair of thin gold and silver spirals either side
//   the railing: a loose swag of small white string lights
//   the floor stays clear (no confetti, no balloons: Monti, "They might be better left out")
// Fireworks on the last nights are the porch screen's (js/art/fireworks.js).
const NY_GOLD = ['#9a7420', '#d4a43a', '#f6dc8a'], NY_SILVER = ['#7e8292', '#c3c7d2', '#f4f5fa'], NY_INK = '#26232a';
const NY_PIN_Y = 25;
// the banner's two ends, centred on the opening; a home whose sun or moon sits further left than usual (the Pacific
// coast) slides the set left so its right-hand spiral clears the moon
const nyEnds = (rid) => { const dx = Math.max(-64, Math.min(0, (REGION[rid]?.sunX || 318) - 318) * 1.2); return [84 + dx, 272 + dx]; };
// after dark the metal takes only a touch of the night tint, so the gold and silver still catch the light
const nyC = (k, c, amt = 1) => (k.tod === 'night' ? mix(c, '#2c3160', 0.12 * amt) : k.tod === 'dusk' ? mix(c, '#5b4060', 0.06 * amt) : c);
const nyGlint = (x, y, r, col) => `<path d="M${f(x)} ${f(y - r)}Q${f(x + r * 0.16)} ${f(y - r * 0.16)} ${f(x + r)} ${f(y)}Q${f(x + r * 0.16)} ${f(y + r * 0.16)} ${f(x)} ${f(y + r)}Q${f(x - r * 0.16)} ${f(y + r * 0.16)} ${f(x - r)} ${f(y)}Q${f(x - r * 0.16)} ${f(y - r * 0.16)} ${f(x)} ${f(y - r)}Z" fill="${col}"/>`;
// foil: a gold or silver gradient with a bright band and a darker fold, so the metal reads as shiny, not flat paper.
// Its id carries the hour, since the night tint changes the stops (a page can hold more than one porch).
function nyFoil(k, kind, angle = 90) {
  const id = `nyfoil-${kind}-${angle}-${k.tod}`, stops = kind === 'gold'
    ? [[0, '#fff3c0'], [0.3, '#f0cb62'], [0.52, '#b98a2c'], [0.7, '#f6d983'], [1, '#a47722']]
    : [[0, '#ffffff'], [0.3, '#dfe3ec'], [0.52, '#9da3b2'], [0.72, '#f1f3f8'], [1, '#8b91a0']];
  const r = (angle * Math.PI) / 180, x2 = f(50 + Math.cos(r) * 50), y2 = f(50 + Math.sin(r) * 50), x1 = f(50 - Math.cos(r) * 50), y1 = f(50 - Math.sin(r) * 50);
  k.raw(`<defs><linearGradient id="${id}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${nyC(k, c, 0.35)}"/>`).join('')}</linearGradient></defs>`);
  return `url(#${id})`;
}
// a glint that twinkles slowly (styles/porch.css .ny-twinkle; still with reduced motion)
const nyTwinkle = (x, y, r, col, delay) => `<g class="ny-twinkle" style="animation-delay:${f(delay)}s">${nyGlint(x, y, r, col)}</g>`;
function nyLights(k, lit) {
  // small white bulbs on a dark wire, in tight scallops along the beam face; clear glass by day
  const pts = [], n = 48, x0 = 12, x1 = POST_X - 6, sc = 10, bulbs = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x0 + t * (x1 - x0), 16 + Math.abs(Math.sin(t * Math.PI * sc)) * 5]); }
  for (let i = 0; i < sc; i++) { const t = (i + 0.5) / sc; bulbs.push([x0 + t * (x1 - x0), 21]); bulbs.push([x0 + (i + 0.22) / sc * (x1 - x0), 18.6]); bulbs.push([x0 + (i + 0.78) / sc * (x1 - x0), 18.6]); }
  k.line(pts, lit ? '#2d2826' : '#d6cfc4', 0.9, { raw: true, smooth: true });
  if (lit) for (const [x, y] of bulbs) k.glow(x, y + 4, k.tod === 'night' ? 11 : 9, '#f4f2ff', k.tod === 'night' ? 0.55 : 0.4);
  k.raw(bulbs.map(([x, y]) => `<rect x="${f(x - 1)}" y="${f(y)}" width="2" height="1.8" fill="${lit ? '#2d2826' : '#bdb5a8'}"/><ellipse cx="${f(x)}" cy="${f(y + 4)}" rx="2.2" ry="2.8" fill="${lit ? '#fbfaff' : '#fbfcff'}" ${lit ? '' : 'stroke="#d3d8e2" stroke-width=".4"'}/><circle cx="${f(x - 0.6)}" cy="${f(y + 3.2)}" r=".7" fill="#ffffff"/>`).join(''));
}
function nySpiralAt(k, x, y0, len, cols, turns) {
  // a thin hanging foil spiral: a narrow ribbon twisting down, light on the faces turned to us, tapering to a point
  const [d, m, l] = cols.map((c) => nyC(k, c)), n = Math.round(turns * 12);
  let s = '';
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n, a0 = u0 * turns * Math.PI * 2, a1 = u1 * turns * Math.PI * 2;
    const w = (u) => 5.4 * (1 - u * 0.5), face = Math.cos((a0 + a1) / 2);
    const p0 = [x + Math.sin(a0) * w(u0), y0 + u0 * len], p1 = [x + Math.sin(a1) * w(u1), y0 + u1 * len];
    s += `<path d="M${f(p0[0])} ${f(p0[1])}L${f(p1[0])} ${f(p1[1])}" stroke="${face > 0.8 ? '#fffbea' : face > 0.35 ? l : face > -0.35 ? m : d}" stroke-width="${f(2.8 * (1 - u0 * 0.4))}" stroke-linecap="round"/>`;
  }
  k.raw(`<path d="M${f(x)} ${f(y0 - 3)}V${f(y0)}" stroke="#8a7a6a" stroke-width=".6"/><g fill="none">${s}</g>`);
}
function nyPom(k, x, y, r, cols) {
  // a tissue pom-pom: a crisp ball of many fine pleated layers fanning out from the middle, a fringed edge, lit from the
  // upper left, with one bright highlight edge
  const [d, m, l] = cols.map((c) => nyC(k, c)), gold = cols === NY_GOLD;
  const foil = nyFoil(k, gold ? 'gold' : 'silver', 55), rim = gold ? '#fff3c0' : '#ffffff';
  const edge = (rr, n, jag) => { let p = ''; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, q = rr * (i % 2 ? 1 - jag : 1) * (1 - ((i * 7) % 5) * 0.012); p += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * q)} ${f(y + Math.sin(a) * q)}`; } return p + 'Z'; };
  let s = `<path d="${edge(r, 64, 0.07)}" transform="translate(1 1.6)" fill="#1f1820" opacity=".2"/>`;
  s += `<path d="${edge(r, 64, 0.07)}" fill="${d}"/><path d="${edge(r * 0.92, 56, 0.06)}" fill="${foil}"/>`;
  // pleats: fine lines fanning out, lighter on the lit side, darker on the shadow side
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + 0.05, lit = Math.cos(a + 2.3), r0 = r * (0.12 + (i % 3) * 0.06), r1 = r * (0.86 + (i % 2) * 0.06);
    const col = lit > 0.3 ? l : lit < -0.3 ? d : m;
    s += `<path d="M${f(x + Math.cos(a) * r0)} ${f(y + Math.sin(a) * r0)}L${f(x + Math.cos(a) * r1)} ${f(y + Math.sin(a) * r1)}" stroke="${col}" stroke-width=".55" opacity=".8"/>`;
  }
  // inner fringed layers, smaller and brighter toward the middle
  s += `<path d="${edge(r * 0.62, 40, 0.1)}" fill="none" stroke="${d}" stroke-width=".5" opacity=".55"/><path d="${edge(r * 0.34, 28, 0.12)}" fill="${l}" stroke="${d}" stroke-width=".4" opacity=".9"/>`;
  // the highlight edge, upper left
  const h0 = Math.PI * 1.05, h1 = Math.PI * 1.55, hr = r * 0.86;
  s += `<path d="M${f(x + Math.cos(h0) * hr)} ${f(y + Math.sin(h0) * hr)}A${f(hr)} ${f(hr)} 0 0 1 ${f(x + Math.cos(h1) * hr)} ${f(y + Math.sin(h1) * hr)}" fill="none" stroke="${rim}" stroke-width="1.4" stroke-linecap="round" opacity=".9"/>`;
  k.raw(s + nyTwinkle(x + r * 0.5, y - r * 0.45, 3, '#ffffff', gold ? 0.3 : 2));
}
function nyBanner(k, year, [ax, bx]) {
  // the year being welcomed, the hero piece: black swallowtail flags trimmed in silver, with big gold digits and a fringe
  // of gold glitter
  const chars = year ? String(year).split('') : ['*', '*', '*', '*'], ay = NY_PIN_Y + 4, sag = 14, fw = 44, fh = 57, drop = 4;
  const at = (t) => [ax + (bx - ax) * t, ay + sag * 4 * t * (1 - t)];
  const tw = []; for (let i = 0; i <= 20; i++) tw.push(at(i / 20));
  const goldFoil = nyFoil(k, 'gold'), silverFoil = nyFoil(k, 'silver', 60), cord = nyC(k, '#d9b24a', 0.35);
  k.line(tw.map(([x, y]) => [x + 0.5, y + 1]), '#1f1820', 1.8, { smooth: true, o: 0.2 }); k.line(tw, cord, 1.6, { smooth: true });
  k.line(tw.map(([x, y]) => [x, y - 0.5]), nyC(k, '#fff3c0', 0.35), 0.5, { smooth: true, o: 0.8 });
  const ink = nyC(k, NY_INK, 0.4), [gd, gm, gl] = NY_GOLD, gold = nyC(k, gm, 0.35), goldL = nyC(k, gl, 0.35), goldD = nyC(k, gd, 0.35), silver = nyC(k, NY_SILVER[1], 0.35), silverL = nyC(k, NY_SILVER[2], 0.35);
  chars.forEach((ch, i) => {
    const t = (i + 0.5) / chars.length, [x, y] = at(t), ang = (0.5 - t) * -8, h = fh, nt = fh - 7;
    const flag = (o, w) => `M${f(-fw / 2 - o)} ${f(-o)}H${f(fw / 2 + o)}V${f(h + o)}L0 ${f(nt + o * 0.4)}L${f(-fw / 2 - o)} ${f(h + o)}Z`;
    let g = `<g transform="translate(${f(x)} ${f(y + drop)}) rotate(${f(ang)})">`
      + `<path d="M-5 -${drop}L0 0.5L5 -${drop}" fill="none" stroke="${cord}" stroke-width="1"/>`
      + `<path d="${flag(0)}" transform="translate(1.4 1.8)" fill="#1f1820" opacity=".25"/>`
      + `<path d="${flag(1.7)}" fill="${silverFoil}"/><path d="${flag(0)}" fill="${ink}"/>`
      + `<path d="M${f(-fw / 2)} ${f(h * 0.5)}L${f(-fw / 2 + 9)} 0H${f(-fw / 2 + 15)}L${f(-fw / 2)} ${f(h * 0.82)}Z" fill="#ffffff" opacity=".07"/>`
      + `<path d="M${f(-fw / 2 + 2.4)} 2.6H${f(fw / 2 - 2.4)}" stroke="${silverL}" stroke-width=".7" opacity=".8"/>`;
    // gold glitter gathered along the bottom edge
    for (let q = 0; q < 16; q++) {
      const u = ((q * 37) % 16) / 15, px = -fw / 2 + 2 + u * (fw - 4), edge = px < 0 ? h - 2 - (h - nt) * ((px + fw / 2) / (fw / 2)) : h - 2 - (h - nt) * ((fw / 2 - px) / (fw / 2)), py = edge - 1 - ((q * 13) % 7) * 0.9;
      g += `<circle cx="${f(px)}" cy="${f(py)}" r="${f(0.45 + ((q * 5) % 3) * 0.25)}" fill="${q % 4 === 0 ? silverL : q % 3 ? gold : goldL}"/>`;
    }
    if (ch === '*') g += nyGlint(0, 23, 11, goldFoil);
    else {
      const txt = (dx, dy, fill, extra = '') => `<text x="${f(dx)}" y="${f(40 + dy)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="40" font-weight="700" fill="${fill}"${extra}>${ch}</text>`;
      g += txt(0.9, 1.1, goldD) + txt(0, 0, goldFoil) + txt(-0.5, -0.6, 'none', ` stroke="#fff6d0" stroke-width=".5" opacity=".7"`);
    }
    k.raw(g + `<circle cx="0" cy="2.4" r="1.1" fill="${goldD}"/></g>`);
  });
  // sparkle: gold and white glints and soft dots clustered round the banner, thinning out away from it
  const cx = (ax + bx) / 2, cy = ay + 44; let sp = '';
  if (k.tod === 'night' || k.tod === 'dusk') k.glow(cx, cy, 80, '#ffe7a0', 0.18);
  for (let i = 0; i < 48; i++) {
    const a = i * 2.39996, rr = 0.62 + (i / 48) * 0.3, x = cx + Math.cos(a) * (bx - ax) * 0.62 * rr, y = cy + Math.sin(a) * 50 * rr;
    if (Math.abs(x - cx) < (bx - ax) / 2 + 2 && y > ay - 2 && y < ay + 74) continue;   // not on the flags
    const fade = 1 - (i / 48) * 0.6;
    sp += i % 2 === 0 ? nyGlint(x, y, (1.8 + (i % 5) * 0.8) * (0.6 + fade * 0.4), i % 4 === 0 ? '#ffffff' : i % 4 === 2 ? silverL : goldL) : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.8 + (i % 3) * 0.4)}" fill="${i % 3 ? '#fff6dc' : goldL}" opacity="${f(0.55 * fade + 0.3)}"/>`;
  }
  // a glint catching the top corners of a few flags
  for (const [j, [t, side]] of [[0.125, -1], [0.375, 1], [0.625, -1], [0.875, 1]].entries()) { const [x, y] = at(t); sp += nyTwinkle(x + side * fw * 0.48, y + drop + 1, 3, '#ffffff', j * 1.3); }
  for (const [j, [x, y, r]] of [[ax - 4, ay + 46, 3.4], [bx + 6, ay + 40, 3.8], [cx - 30, ay + fh + 18, 2.8], [cx + 34, ay + fh + 14, 3]].entries()) sp += nyTwinkle(x, y, r, j % 2 ? '#fff3c0' : '#ffffff', 0.6 + j * 1.1);
  k.raw(sp);
}
function nyTinselSwag(k, a, b, sag) {
  // a dense twist of gold and silver foil in one shallow swag: two foil bands twisted round each other inside a thick
  // halo of short foil strands, bright flecks on the strands and a few white glints along it
  const N = 40, pts = []; for (let i = 0; i <= N; i++) { const t = i / N; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + sag * 4 * t * (1 - t)]); }
  k.line(pts.map(([x, y]) => [x + 0.8, y + 2.4]), '#1f1820', 7, { smooth: true, o: 0.16 });
  let s = '';
  pts.forEach(([x, y], i) => {
    for (let j = 0; j < 12; j++) {
      const an = (i * 2.3 + j * 0.53) % (Math.PI * 2), r = 3.6 + ((i * 5 + j * 3) % 5) * 0.8, sil = (i + j) % 3 === 0;
      const c = sil ? NY_SILVER[1 + ((i + j) % 2)] : NY_GOLD[(i * 3 + j) % 3];
      s += `<path d="M${f(x)} ${f(y)}l${f(Math.cos(an) * r)} ${f(Math.sin(an) * r)}" stroke="${nyC(k, c, 0.3)}" stroke-width="1.1" stroke-linecap="round"/>`;
      if ((i * 7 + j) % 9 === 0) s += `<circle cx="${f(x + Math.cos(an) * r)}" cy="${f(y + Math.sin(an) * r)}" r=".75" fill="#fffbea"/>`;
    }
  });
  k.raw(`<g fill="none">${s}</g>`);
  // the twist: gold and silver bands crossing every few pixels
  const band = (ph, col) => k.line(pts.map(([x, y], i) => [x, y + Math.sin(i * 1.3 + ph) * 1.6]), nyC(k, col, 0.3), 1.7, { smooth: true });
  band(0, NY_GOLD[2]); band(Math.PI, NY_SILVER[2]);
  let g = '';
  for (let i = 4; i < N; i += 9) g += nyGlint(pts[i][0], pts[i][1] - 1, 3.2, '#ffffff');
  k.raw(g);
  return pts;
}
function nyBeam(k, ends, lit, rid) {
  const [ax, bx] = ends, R = REGION[rid] || {}, sx = R.sunX || 304, sy = R.sunY || 80;
  // gold and silver tinsel swagged from each beam corner to the banner's pom-poms, behind the white lights
  for (const [a, b] of [[[12, 17], [ax - 4, NY_PIN_Y + 4]], [[bx + 4, NY_PIN_Y + 4], [POST_X - 4, 17]]]) if (b[0] - a[0] > 24) nyTinselSwag(k, a, b, 18);
  nyLights(k, lit);
  // a spiral above the sun or moon stops short of it
  const nySpiral = (k2, x, y0, len, cols, turns) => nySpiralAt(k2, x, y0, Math.abs(x - sx) < 40 ? Math.min(len, Math.max(14, sy - 36 - y0)) : len, cols, Math.abs(x - sx) < 40 ? Math.max(1.5, turns * 0.45) : turns);
  nySpiral(k, ax - 25, NY_PIN_Y + 2, 48, NY_SILVER, 4.5); nySpiral(k, ax - 37, NY_PIN_Y + 2, 34, NY_GOLD, 3.5);
  nySpiral(k, bx + 25, NY_PIN_Y + 2, 48, NY_GOLD, 4.5); nySpiral(k, bx + 37, NY_PIN_Y + 2, 34, NY_SILVER, 3.5);
}
function nyRailLights(k, rail) {
  // a loose swag of small white string lights along the railing, glowing at dusk and night
  const pins = GARLAND_PINS[rail] || [4, 68, 132, 196, 260, 324, 388], y0 = RAIL_Y + 5, sag = GARLAND_PINS[rail] ? 11 : 9, lit = k.tod === 'night' || k.tod === 'dusk';
  const pts = [], bulbs = [];
  for (let s = 0; s < pins.length - 1; s++) {
    const a = pins[s], b = pins[s + 1];
    for (let i = s ? 1 : 0; i <= 14; i++) { const t = i / 14; pts.push([a + (b - a) * t, y0 + sag * 4 * t * (1 - t)]); }
    for (let i = 1; i < 6; i++) { const t = i / 6; bulbs.push([a + (b - a) * t, y0 + sag * 4 * t * (1 - t)]); }
  }
  k.line(pts, lit ? '#3a3430' : '#d6cfc4', 0.8, { smooth: true });
  if (lit) for (const [x, y] of bulbs) k.glow(x, y + 2.6, k.tod === 'night' ? 9 : 7, '#f4f2ff', k.tod === 'night' ? 0.5 : 0.35);
  k.raw(bulbs.map(([x, y]) => `<ellipse cx="${f(x)}" cy="${f(y + 2.6)}" rx="1.8" ry="2.3" fill="#fbfcff" ${lit ? '' : 'stroke="#d3d8e2" stroke-width=".4"'}/><circle cx="${f(x - 0.5)}" cy="${f(y + 2)}" r=".6" fill="#ffffff"/>`).join(''));
}
const NEW_YEAR = {
  floor: (dk, rid) => { nyRailLights(dk, REGION[rid]?.porch.rail); },
  frame: (dk, rid, lit, year) => {
    const ends = nyEnds(rid);
    nyBeam(dk, ends, lit, rid); nyBanner(dk, year, ends);
    nyPom(dk, ends[0] - 7, NY_PIN_Y + 3, 17, NY_GOLD); nyPom(dk, ends[1] + 7, NY_PIN_Y + 3, 17, NY_SILVER);
    return true;   // its own white string lights in place of the warm porch lights
  },
};


// ── Valentine's Day, Lunar New Year and Easter (batch 1 of the rest, Monti 2026-12-25: "Let's implement the other
// holidays and hats too please"). Each keeps to what New Year's taught: one clear focal piece hung from the middle of
// the beam (centred like the year banner, sliding left where the sun sits further left), at most one small piece on
// the post, nothing on the floor, real-world materials (cut paper, twine, painted eggs).
const swagPts = ([ax, ay], [bx, by], sag, n = 24) => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([ax + (bx - ax) * t, ay + (by - ay) * t + sag * 4 * t * (1 - t)]); } return pts; };
const atSwag = (pts, t) => pts[Math.round(t * (pts.length - 1))];
function twine(k, pts, col = '#b89a6e') {
  k.line(pts.map(([x, y]) => [x + 0.6, y + 1.2]), '#1f1820', 1.6, { smooth: true, o: 0.16 });
  k.line(pts, nyC(k, col), 1.1, { smooth: true });
}
const pin = (k, x, y) => { k.dot(x, y, 1.6, '#5a4636'); k.dot(x - 0.4, y - 0.4, 0.5, '#c9b49a'); };
const HEART = 'M0 -.25C-.15 -.55 -.62 -.52 -.56 -.08C-.5 .24 -.16 .42 0 .62C.16 .42 .5 .24 .56 -.08C.62 -.52 .15 -.55 0 -.25Z';
/** a cut-paper heart, centre (x, y), s across, turned by rot degrees */
function paperHeart(k, x, y, s, col, rot = 0) {
  const d = mix(col, '#3a1f24', 0.32), l = mix(col, '#fff6f0', 0.45);
  k.raw(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})">`
    + `<path d="${HEART}" transform="translate(.05 .09)" fill="#1f1820" opacity=".2"/>`
    + `<path d="${HEART}" fill="${nyC(k, col)}" stroke="${nyC(k, d)}" stroke-width="${f(0.7 / s)}"/>`
    + `<path d="M0 -.22L0 .55" stroke="${nyC(k, d)}" stroke-width="${f(0.5 / s)}" opacity=".35"/>`
    + `<path d="M-.42 -.2C-.4 -.38 -.22 -.42 -.14 -.3" fill="none" stroke="${nyC(k, l)}" stroke-width="${f(1 / s)}" stroke-linecap="round" opacity=".8"/></g>`);
}
const VAL_REDS = ['#c8323c', '#e0707e', '#f3d9d2', '#b0283a', '#e89aa2'];
const VALENTINES = {
  floor: () => {},
  frame: (dk, rid) => {
    // a garland of paper hearts on twine, in two soft swags from three pins, the middle heart the biggest
    const [ax, bx] = nyEnds(rid), y0 = NY_PIN_Y + 4, mx = (ax + bx) / 2;
    const left = swagPts([ax, y0], [mx, y0], 20), right = swagPts([mx, y0], [bx, y0], 20);
    twine(dk, left); twine(dk, right);
    const hearts = [];
    for (const [pts, side] of [[left, -1], [right, 1]]) for (const t of side < 0 ? [0.3, 0.68] : [0.32, 0.7]) hearts.push([...atSwag(pts, t), side, t]);
    hearts.forEach(([x, y, side, t], i) => {
      const s = 18, col = VAL_REDS[i % VAL_REDS.length];
      dk.line([[x, y], [x, y + 3]], nyC(dk, '#b89a6e'), 0.7);
      paperHeart(dk, x, y + 3 + s * 0.42, s, col, side * (6 - t * 12) + ((i * 7) % 5) - 2);
    });
    { // the centre heart, a third bigger, on a white paper doily with a scalloped, pierced edge
      const hx = mx, hy = y0 + 4 + 20, R = 21;
      let d = ''; for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2, rr = R + Math.cos(a * 16) * 1.6; d += `${i ? 'L' : 'M'}${f(hx + Math.cos(a) * rr)} ${f(hy + Math.sin(a) * rr)}`; }
      let holes = ''; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; holes += `<circle cx="${f(hx + Math.cos(a) * (R - 3.4))}" cy="${f(hy + Math.sin(a) * (R - 3.4))}" r=".9" fill="${nyC(dk, '#d9cfc6')}"/>`; }
      dk.raw(`<path d="${d}Z" transform="translate(1 1.6)" fill="#1f1820" opacity=".18"/><path d="${d}Z" fill="${nyC(dk, '#fbf8f3')}" stroke="${nyC(dk, '#d9cfc6')}" stroke-width=".5"/>${holes}<circle cx="${f(hx)}" cy="${f(hy)}" r="${f(R - 6)}" fill="none" stroke="${nyC(dk, '#e4dbd2')}" stroke-width=".5" stroke-dasharray="1.4 1.2"/>`);
      paperHeart(dk, hx, hy + 1, 27, '#c8323c', 0);
    }
    for (const x of [ax, mx, bx]) pin(dk, x, y0);
    // a small heart of twigs on the post, tied with a red ribbon
    const cx = POST_X + POST_W / 2, cy = 112;
    dk.line([[cx, cy - 24], [cx, cy - 10]], nyC(dk, '#c8323c'), 1, { sh: true }); pin(dk, cx, cy - 24);
    const sc = 26, hp = (t) => { const a = t * Math.PI * 2; return [cx + sc * 0.5 * 16 * Math.pow(Math.sin(a), 3) / 16, cy + 4 - sc * 0.5 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; };
    for (let r = 0; r < 4; r++) { const pts = []; for (let i = 0; i <= 40; i++) pts.push(hp(i / 40)).toString; dk.line(pts.map(([x, y]) => [x + Math.sin(r * 2.1) * 0.7, y + Math.cos(r * 1.7) * 0.7]), nyC(dk, ['#6e5038', '#8a6a4a', '#5a4030', '#9a7a58'][r]), 1.1, { smooth: true, sh: r === 0 }); }
    bow(dk, cx, cy - 9, 0.7, '#c8323c');
    return false;   // the warm porch lights stay
  },
};
// Lunar New Year: three round red paper lanterns, the middle one biggest, with gold caps and long gold tassels; they
// glow at dusk and night in place of the warm porch lights. A red diamond with a gold paper-cut flower on the post.
const LNY_RED = '#c4302a', LNY_GOLD = '#d9a93a';
function lantern(k, x, y0, drop, r, lit, mark = false) {
  const cy = y0 + drop + r * 0.85, red = nyC(k, LNY_RED), redD = nyC(k, '#8a1f1c'), redL = nyC(k, lit ? '#f2704a' : '#de5a40'), gold = nyC(k, LNY_GOLD), goldD = nyC(k, '#9a7420');
  k.line([[x, y0], [x, cy - r * 0.85]], nyC(k, '#3a2a22'), 0.9);
  if (lit) k.glow(x, cy, r * 2.6, '#ff8a4a', k.tod === 'night' ? 0.55 : 0.4);
  const rx = r, ry = r * 0.85;
  let s = `<ellipse cx="${f(x + 1.2)}" cy="${f(cy + 1.8)}" rx="${f(rx)}" ry="${f(ry)}" fill="#1f1820" opacity=".2"/>`;
  s += `<ellipse cx="${f(x)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${red}" stroke="${redD}" stroke-width=".8"/>`;
  s += `<ellipse cx="${f(x - rx * 0.12)}" cy="${f(cy - ry * 0.08)}" rx="${f(rx * 0.62)}" ry="${f(ry * 0.78)}" fill="${redL}" opacity="${lit ? 0.85 : 0.5}"/>`;
  for (const u of [-0.72, -0.38, 0, 0.38, 0.72]) s += `<path d="M${f(x)} ${f(cy - ry)}Q${f(x + u * rx * 1.25)} ${f(cy)} ${f(x)} ${f(cy + ry)}" fill="none" stroke="${redD}" stroke-width=".6" opacity=".7"/>`;
  const cap = (yy, w, h) => `<rect x="${f(x - w / 2)}" y="${f(yy)}" width="${f(w)}" height="${f(h)}" rx="1" fill="${gold}" stroke="${goldD}" stroke-width=".6"/>`;
  s += cap(cy - ry - 2.6, rx * 0.9, 3.4) + cap(cy + ry - 0.8, rx * 0.9, 3.4);
  if (mark) {
    // a gold paper-cut window flower on the front: a round medallion with eight petals and a cut-out ring
    const mr = r * 0.42, gL = nyC(k, '#f4d27a');
    s += `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(mr + 1.4)}" fill="${redD}" opacity=".5"/><circle cx="${f(x)}" cy="${f(cy)}" r="${f(mr)}" fill="${gold}" stroke="${goldD}" stroke-width=".6"/>`;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, px = x + Math.cos(a) * mr * 0.55, py = cy + Math.sin(a) * mr * 0.55; s += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(mr * 0.34)}" ry="${f(mr * 0.15)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(px)} ${f(py)})" fill="${red}"/>`; }
    s += `<circle cx="${f(x)}" cy="${f(cy)}" r="${f(mr * 0.22)}" fill="${gL}" stroke="${red}" stroke-width=".7"/><circle cx="${f(x)}" cy="${f(cy)}" r="${f(mr * 0.86)}" fill="none" stroke="${red}" stroke-width=".6" stroke-dasharray="1.2 1"/>`;
  }
  const ty = cy + ry + 2.6, tl = r * 1.5;
  s += `<rect x="${f(x - 1.6)}" y="${f(ty)}" width="3.2" height="2.6" fill="${gold}"/>`;
  for (let i = -3; i <= 3; i++) s += `<path d="M${f(x + i * 0.45)} ${f(ty + 2.4)}L${f(x + i * 0.9)} ${f(ty + 2.4 + tl)}" stroke="${i % 2 ? goldD : gold}" stroke-width=".8"/>`;
  k.raw(s);
}
const LUNAR_NEW_YEAR_ART = {
  floor: () => {},
  frame: (dk, rid, lit) => {
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 2, half = (bx - ax) / 2;
    lantern(dk, mx - half * 0.68, y0, 6, 15, lit); lantern(dk, mx + half * 0.68, y0, 6, 15, lit);
    lantern(dk, mx, y0, 12, 21, lit, true);
    for (const x of [mx - half * 0.68, mx, mx + half * 0.68]) pin(dk, x, y0);
    // the diamond on the post
    const cx = POST_X + POST_W / 2, cy = 118, R = 13;
    dk.line([[cx, cy - R - 8], [cx, cy - R]], nyC(dk, LNY_RED), 1); pin(dk, cx, cy - R - 8);
    const dia = (r) => `M${f(cx)} ${f(cy - r)}L${f(cx + r)} ${f(cy)}L${f(cx)} ${f(cy + r)}L${f(cx - r)} ${f(cy)}Z`;
    let s = `<path d="${dia(R)}" transform="translate(1.2 1.8)" fill="#1f1820" opacity=".2"/><path d="${dia(R)}" fill="${nyC(dk, LNY_RED)}" stroke="${nyC(dk, '#8a1f1c')}" stroke-width=".7"/>`;
    s += `<path d="${dia(R - 2.2)}" fill="none" stroke="${nyC(dk, LNY_GOLD)}" stroke-width=".9"/>`;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; s += `<ellipse cx="${f(cx + Math.cos(a) * 3.6)}" cy="${f(cy + Math.sin(a) * 3.6)}" rx="2.6" ry="1.3" transform="rotate(${f((a * 180) / Math.PI)} ${f(cx + Math.cos(a) * 3.6)} ${f(cy + Math.sin(a) * 3.6)})" fill="${nyC(dk, LNY_GOLD)}"/>`; }
    s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="1.6" fill="${nyC(dk, LNY_RED)}" stroke="${nyC(dk, LNY_GOLD)}" stroke-width=".6"/>`;
    dk.raw(s);
    return true;   // the lanterns light the porch at dusk and night
  },
};
// Easter: a twine garland of painted eggs in soft spring colours (bands, zigzags and dots), and a spring wreath of
// willow twigs with daffodils, pink tulips and two eggs tucked in on the post.
const EGG = 'M0 -.62C.3 -.62 .46 -.18 .46 .12C.46 .44 .26 .62 0 .62C-.26 .62 -.46 .44 -.46 .12C-.46 -.18 -.3 -.62 0 -.62Z';
const EGG_COLS = [['#9cc7e0', '#f6f0e2'], ['#f0c4cf', '#ffffff'], ['#f2d98a', '#e98a6a'], ['#b9d9a8', '#f6f0e2'], ['#cdb8e3', '#f2d98a']];
function paintedEgg(k, x, y, s, i, rot = 0, rich = false) {
  const [c, p] = EGG_COLS[i % EGG_COLS.length], d = mix(c, '#3a3040', 0.3), id = `egg${i}${Math.round(x)}${Math.round(y)}`;
  let pat = '';
  const kind = rich ? 3 : i % 3;
  if (kind === 3) {
    // painted in bands like a pysanka: a deep band round the middle with a wave and dots, thin bands above and below,
    // a little star on the crown
    const dc = nyC(k, mix(c, '#2a3a5a', 0.45));
    let w = 'M-.5 .06'; for (let j = 0; j <= 10; j++) w += `Q${f(-0.5 + (j + 0.5) * 0.1)} ${j % 2 ? 0.2 : -0.08} ${f(-0.5 + (j + 1) * 0.1)} .06`;
    pat = `<rect x="-.5" y="-.14" width="1" height=".4" fill="${dc}"/><path d="${w}" fill="none" stroke="${nyC(k, p)}" stroke-width=".05"/>`
      + [-0.3, -0.1, 0.1, 0.3].map((u) => `<circle cx="${u}" cy="-.04" r=".035" fill="${nyC(k, '#ffffff')}"/><circle cx="${u + 0.1}" cy=".17" r=".035" fill="${nyC(k, '#ffffff')}"/>`).join('')
      + `<rect x="-.5" y="-.24" width="1" height=".04" fill="${dc}"/><rect x="-.5" y=".32" width="1" height=".04" fill="${dc}"/><rect x="-.5" y=".42" width="1" height=".03" fill="${nyC(k, p)}"/>`
      + `<path d="M0 -.56L.04 -.47L.13 -.45L.06 -.39L.08 -.3L0 -.35L-.08 -.3L-.06 -.39L-.13 -.45L-.04 -.47Z" fill="${dc}"/>`;
  } else if (kind === 0) pat = `<rect x="-.5" y="-.1" width="1" height=".16" fill="${nyC(k, p)}"/><rect x="-.5" y=".2" width="1" height=".06" fill="${nyC(k, d)}" opacity=".5"/>`;
  else if (kind === 1) { let z = 'M-.5 0'; for (let j = 0; j <= 8; j++) z += `L${f(-0.5 + j * 0.125)} ${j % 2 ? -0.12 : 0.04}`; pat = `<path d="${z}" fill="none" stroke="${nyC(k, p)}" stroke-width=".09"/><path d="${z}" transform="translate(0 .28)" fill="none" stroke="${nyC(k, p)}" stroke-width=".06"/>`; }
  else pat = [[-0.2, -0.3], [0.15, -0.15], [-0.18, 0.12], [0.2, 0.3], [0, 0.42], [-0.05, -0.05]].map(([u, v]) => `<circle cx="${u}" cy="${v}" r=".07" fill="${nyC(k, p)}"/>`).join('');
  k.raw(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})"><clipPath id="${id}"><path d="${EGG}"/></clipPath>`
    + `<path d="${EGG}" transform="translate(.06 .08)" fill="#1f1820" opacity=".2"/><path d="${EGG}" fill="${nyC(k, c)}"/>`
    + `<g clip-path="url(#${id})">${pat}</g><path d="${EGG}" fill="none" stroke="${nyC(k, d)}" stroke-width="${f(0.6 / s)}"/>`
    + `<ellipse cx="-.18" cy="-.3" rx=".08" ry=".16" fill="#ffffff" opacity=".6"/></g>`);
}
function daffodil(k, x, y, s) {
  let p = '';
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; p += `<ellipse cx="${f(x + Math.cos(a) * s * 0.5)}" cy="${f(y + Math.sin(a) * s * 0.5)}" rx="${f(s * 0.42)}" ry="${f(s * 0.24)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(x + Math.cos(a) * s * 0.5)} ${f(y + Math.sin(a) * s * 0.5)})" fill="${nyC(k, '#f6dc5a')}" stroke="${nyC(k, '#c9a332')}" stroke-width=".4"/>`; }
  k.raw(p + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.32)}" fill="${nyC(k, '#f0a032')}" stroke="${nyC(k, '#c87a22')}" stroke-width=".5"/>`);
}
function tulip(k, x, y, s, ang) {
  const c = nyC(k, '#e98aa2'), d = nyC(k, '#b85a72');
  k.raw(`<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)}) scale(${f(s)})"><path d="M-.4 -.1C-.42 .3 -.2 .5 0 .5C.2 .5 .42 .3 .4 -.1L.22 .06L0 -.2L-.22 .06Z" fill="${c}" stroke="${d}" stroke-width="${f(0.5 / s)}"/></g>`);
}
const EASTER = {
  floor: () => {},
  frame: (dk, rid) => {
    const [ax, bx] = nyEnds(rid), y0 = NY_PIN_Y + 4, mx = (ax + bx) / 2;
    const pts = swagPts([ax, y0], [bx, y0], 26, 30);
    twine(dk, pts);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, [x, y] = atSwag(pts, t), drop = i === 3 ? 6 : 3 + ((i * 5) % 3) * 2, s = i === 3 ? 27 : 17;
      if (i === 3) dk.raw(`<g class="hol-wobble" style="transform-origin:${f(x)}px ${f(y)}px">`);   // the centre egg wobbles when tapped (js/screens/porch.js)
      dk.line([[x, y], [x, y + drop]], nyC(dk, ['#e98aa2', '#9cc7e0', '#f2d98a'][i % 3]), 0.8);
      paintedEgg(dk, x, y + drop + s * 0.6, s, i, i === 3 ? 0 : ((i * 13) % 9) - 4, i === 3);
      if (i === 3) dk.raw('</g>');
    }
    for (const x of [ax, bx]) pin(dk, x, y0);
    void mx;
    // the spring wreath on the post
    const cx = POST_X + POST_W / 2, cy = 117, R = 13.5;
    dk.line([[cx - 3, cy - R + 2], [cx, cy - 28], [cx + 3, cy - R + 2]], nyC(dk, '#9cc7e0'), 1.1, { sh: true }); pin(dk, cx, cy - 28);
    dk.raw(`<circle cx="${f(cx + 1.4)}" cy="${f(cy + 2.2)}" r="${R}" fill="none" stroke="#1f1820" stroke-width="7" opacity=".18"/>`);
    for (let r = 0; r < 5; r++) { const pts2 = []; for (let i = 0; i <= 36; i++) { const a = (i / 36) * Math.PI * 2 + r; pts2.push([cx + Math.cos(a) * (R + Math.sin(a * 3 + r) * 1.6), cy + Math.sin(a) * (R + Math.cos(a * 2 + r) * 1.6)]); } dk.line(pts2, nyC(dk, ['#7a5a3e', '#8f6c4a', '#65492f', '#a07c56', '#7f5f40'][r]), 1.1, { smooth: true }); }
    for (const a of [200, 250, 300, 20, 60]) { const rr = (a * Math.PI) / 180; leafCut(dk, cx + Math.cos(rr) * R, cy + Math.sin(rr) * R, 8, a + 70, '#6f9a52', '#a9c98a', 0.2, { jit: 0.1, so: 0.14, sx: 0.5, sy: 0.8 }); }
    daffodil(dk, cx - R * 0.72, cy - R * 0.72, 7); daffodil(dk, cx + R * 0.9, cy - R * 0.2, 6);
    tulip(dk, cx - R * 0.95, cy + R * 0.3, 8, -30); tulip(dk, cx + R * 0.55, cy - R * 0.85, 7, 25);
    paintedEgg(dk, cx - 4, cy + R * 0.92, 9, 1, -12); paintedEgg(dk, cx + 5, cy + R * 0.88, 8, 0, 14);
    return false;
  },
};

// ── Batch 2: May Day (English Hedgerow), World Migratory Bird Day (Rainforest Lodge), Pride and the Fourth of July (the
// three US homes). Same rules as batch 1: one piece in the middle of the beam, at most one small piece on the post.
const P = (x, y) => `${f(x)} ${f(y)}`;
/** a cloth ribbon streamer hanging from (x, y), len long, with a gentle S; sways from its top (class hol-sway) */
function streamer(k, x, y, len, col, i, w = 2.6) {
  const d = mix(col, '#2a1a20', 0.3), s = (i % 2 ? 1 : -1) * (2 + (i % 3));
  const path = `M${P(x - w / 2, y)}C${P(x - w / 2 + s, y + len * 0.35)} ${P(x - w / 2 - s, y + len * 0.65)} ${P(x - w / 2 + s * 0.6, y + len)}L${P(x + w / 2 + s * 0.6, y + len - 1.6)}C${P(x + w / 2 - s, y + len * 0.65)} ${P(x + w / 2 + s, y + len * 0.35)} ${P(x + w / 2, y)}Z`;
  k.raw(`<g class="hol-sway" style="transform-origin:${f(x)}px ${f(y)}px;--hd:-${f((i * 0.73) % 3)}s;--ht:${f(3.2 + (i % 3) * 0.5)}s"><path d="${path}" fill="${nyC(k, col)}" stroke="${nyC(k, d)}" stroke-width=".4"/></g>`);
}
function blossom(k, x, y, s, col = '#fbf7ee', mid = '#e9a0b0') {
  let p = '';
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - 1.57; p += `<circle cx="${f(x + Math.cos(a) * s * 0.42)}" cy="${f(y + Math.sin(a) * s * 0.42)}" r="${f(s * 0.36)}" fill="${nyC(k, col)}" stroke="${nyC(k, mix(col, '#7a6a5a', 0.35))}" stroke-width=".35"/>`; }
  k.raw(p + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.2)}" fill="${nyC(k, mid)}"/>`);
}
const bluebell = (k, x, y, s, rot) => k.raw(`<g transform="translate(${P(x, y)}) rotate(${f(rot)}) scale(${f(s)})"><path d="M0 -1.4L0 0" stroke="${nyC(k, '#5f7a3e')}" stroke-width="${f(0.5 / s)}"/><path d="M-.45 0C-.5 .5 -.4 .9 -.55 1.05L-.2 .95L0 1.1L.2 .95L.55 1.05C.4 .9 .5 .5 .45 0C.3 -.25 -.3 -.25 -.45 0Z" fill="${nyC(k, '#6a6ad0')}" stroke="${nyC(k, '#44449a')}" stroke-width="${f(0.4 / s)}"/></g>`);
const MAY_RIBBONS = ['#e98aa2', '#f2d26a', '#9cc7e0', '#fbf7ee', '#a9c98a', '#c7a6dc'];
const MAY_DAY = {
  floor: () => {},
  frame: (dk, rid) => {
    // a May garland: two hoops bound crosswise and wound with greenery, hawthorn blossom, cowslips and bluebells, hung
    // from one ribbon at the middle of the beam, with ribbons streaming from its foot
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, cy = y0 + 44, R = 26;
    MAY_RIBBONS.forEach((c, i) => streamer(dk, mx - 8.5 + i * 3.4, cy + R - 2, 36 + ((i * 7) % 5) * 4, c, i, 3));
    dk.line([[mx, y0], [mx, cy - R]], nyC(dk, '#e98aa2'), 1.6, { sh: true });
    const hoop = (rx, ry = R) => { const pts = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; pts.push([mx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return pts; };
    dk.raw(`<ellipse cx="${f(mx + 1.2)}" cy="${f(cy + 2)}" rx="${R}" ry="${R}" fill="none" stroke="#1f1820" stroke-width="6" opacity=".15"/>`);
    for (const [rx, ry] of [[R, R], [8, R], [R, R * 0.3]]) { dk.line(hoop(rx, ry), nyC(dk, '#4f7a3c'), 5, { smooth: true }); dk.line(hoop(rx, ry), nyC(dk, '#6f9a52'), 2.4, { smooth: true, dash: '3 2.5' }); }   // three hoops bound into a ball
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2; leafCut(dk, mx + Math.cos(a) * R, cy + Math.sin(a) * R, 7, (a * 180) / Math.PI + 100, i % 2 ? '#6f9a52' : '#5b8744', '#a9c98a', 0.32, { jit: 0.1, so: 0.12, sx: 0.5, sy: 0.8 }); }
    for (let i = 0; i < 6; i++) { const v = -1 + (i / 5) * 2; leafCut(dk, mx + (i % 2 ? 3 : -3), cy + v * R * 0.85, 6, i % 2 ? 40 : 140, '#6f9a52', '#a9c98a', 0.32, { jit: 0.1, so: 0.12, sx: 0.5, sy: 0.8 }); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 - 1.2; blossom(dk, mx + Math.cos(a) * R, cy + Math.sin(a) * R, i % 3 === 1 ? 6 : 5); }
    for (const a of [0.4, 2.6, 4.4]) daffodil(dk, mx + Math.cos(a) * R, cy + Math.sin(a) * R, 4.2);
    for (const [a, r] of [[1.2, -20], [3.5, 15], [5.6, 30]]) bluebell(dk, mx + Math.cos(a) * (R + 2), cy + Math.sin(a) * (R + 2), 4, r + (a * 180) / Math.PI - 90);
    blossom(dk, mx, cy - R * 0.5, 5.5); blossom(dk, mx, cy + R * 0.5, 5.5); daffodil(dk, mx, cy, 4.6);
    pin(dk, mx, y0);
    // a posy of bluebells and cowslips tied with a ribbon on the post
    const cx = POST_X + POST_W / 2, py = 110;
    dk.line([[cx, py - 22], [cx, py - 8]], nyC(dk, '#9cc7e0'), 1, { sh: true }); pin(dk, cx, py - 22);
    for (let i = 0; i < 5; i++) dk.line([[cx + (i - 2) * 1.3, py - 4], [cx + (i - 2) * 2.4, py + 12]], nyC(dk, '#5f7a3e'), 0.9);
    leafCut(dk, cx - 4, py - 2, 9, 230, '#5b8744', '#a9c98a', 0.3, { jit: 0.1, so: 0.12, sx: 0.5, sy: 0.8 }); leafCut(dk, cx + 4, py - 2, 9, 310, '#6f9a52', '#a9c98a', 0.3, { jit: 0.1, so: 0.12, sx: 0.5, sy: 0.8 });
    bluebell(dk, cx - 5, py - 8, 3.4, -25); bluebell(dk, cx + 5, py - 9, 3.4, 20); bluebell(dk, cx, py - 12, 3.4, 0);
    daffodil(dk, cx - 2, py - 3, 3.4); daffodil(dk, cx + 3, py - 4, 3); blossom(dk, cx, py - 6, 3.6);
    bow(dk, cx, py + 3, 0.55, '#e98aa2');
    return false;
  },
};

/** a cut-paper bird in flight seen from the side, centre (x, y), s across, heading right (flip: left): a small body,
 *  a forked swallow tail and two long wings raised in a V, the near one pale, the far one in shade; ph lifts the wings */
function paperBird(k, x, y, s, col, flip = false, ph = 0) {
  const d = mix(col, '#1f1820', 0.34), l = mix(col, '#fffaf0', 0.35), up = 0.85 + ph * 0.25;
  const body = 'M-.3 .02C-.16 -.08 .12 -.1 .26 -.05C.33 -.03 .37 0 .38 .02C.3 .06 .1 .1 -.3 .06Z';
  const tail = 'M-.26 .03L-.56 -.08L-.42 .05L-.58 .16Z';
  const near = `M-.1 -.02C-.16 ${f(-up * 0.3)} -.3 ${f(-up * 0.6)} -.42 ${f(-up * 0.72)}C-.2 ${f(-up * 0.56)} .02 ${f(-up * 0.3)} .1 -.04Z`;
  const far = `M-.02 -.04C.04 ${f(-up * 0.32)} .12 ${f(-up * 0.56)} .26 ${f(-up * 0.66)}C.16 ${f(-up * 0.4)} .1 ${f(-up * 0.2)} .08 -.04Z`;
  k.raw(`<g transform="translate(${P(x, y)}) scale(${f(flip ? -s : s)} ${f(s)})">`
    + `<g transform="translate(.04 .07)" fill="#1f1820" opacity=".18"><path d="${body}"/><path d="${near}"/></g>`
    + `<path d="${far}" fill="${nyC(k, d)}"/><path d="${tail}" fill="${nyC(k, d)}"/>`
    + `<path d="${body}" fill="${nyC(k, col)}" stroke="${nyC(k, d)}" stroke-width="${f(0.6 / s)}"/>`
    + `<path d="${near}" fill="${nyC(k, l)}" stroke="${nyC(k, d)}" stroke-width="${f(0.6 / s)}"/>`
    + `<path d="M-.06 -.06L-.3 ${f(-up * 0.6)}" stroke="${nyC(k, d)}" stroke-width="${f(0.4 / s)}" opacity=".45"/>`
    + `<path d="M.37 .01L.45 .03L.37 .045Z" fill="#3a3030"/><circle cx=".27" cy="-.02" r=".022" fill="#2a2024"/></g>`);
}
const MBD_COLS = ['#3f8f8a', '#d9a93a', '#e0705a', '#f3ead8', '#4a5f9a'];
const MIGRATORY_BIRD_DAY = {
  floor: () => {},
  frame: (dk, rid) => {
    // a mobile of paper birds on a bleached driftwood branch, hung from one cord at the middle of the beam; each bird
    // turns slowly on its thread
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, by = y0 + 20, half = 64;
    dk.line([[mx - half + 6, by], [mx, y0], [mx + half - 6, by]], nyC(dk, '#b89a6e'), 0.8);
    const wood = [[mx - half, by + 1], [mx - half * 0.5, by - 1.5], [mx, by + 0.5], [mx + half * 0.55, by - 1], [mx + half, by + 1.5]];
    dk.line(wood, nyC(dk, '#8f826e'), 4.4, { smooth: true, sh: true }); dk.line(wood, nyC(dk, '#cfc4b0'), 3, { smooth: true }); dk.line(wood.map(([x, y]) => [x, y - 0.6]), nyC(dk, '#e8e0d0'), 0.8, { smooth: true, o: 0.8 });
    dk.line([[mx - half * 0.5, by - 1.5], [mx - half * 0.62, by - 6]], nyC(dk, '#b0a590'), 1.6);
    const birds = [[-0.86, 20, 21], [-0.45, 40, 24], [0, 26, 34], [0.45, 42, 24], [0.86, 18, 21]];
    birds.forEach(([u, drop, s], i) => {
      const x = mx + u * half, y = by + 0.5;
      dk.raw(`<g class="hol-turn" style="transform-origin:${f(x)}px ${f(y)}px;--hd:-${f(i * 0.9)}s;--ht:${f(5 + (i % 3))}s">`);
      dk.line([[x, y], [x, y + drop]], nyC(dk, '#d8cfc0'), 0.5);
      paperBird(dk, x, y + drop + s * 0.16, s, MBD_COLS[i], i > 2, (i * 0.37) % 1);
      dk.raw('</g>');
    });
    pin(dk, mx, y0);
    return false;
  },
};
/** the flock that passes over on World Migratory Bird Day: a long loose skein of small birds (viewBox 0 0 300 80) */
export function flockSVG({ flip = false, seed = 1 } = {}) {
  const r = rngFrom('flock|' + seed);
  let s = '';
  for (let i = 0; i < 28; i++) {
    const t = i / 27, x = 290 - t * 270 + (r() - 0.5) * 18, y = 40 + Math.sin(t * 5 + seed) * 16 + (r() - 0.5) * 14, w = 4 + r() * 2.4, up = r() < 0.5;
    s += `<path d="M${P(x - w, y - (up ? w * 0.5 : -w * 0.2))}Q${P(x - w * 0.4, y - (up ? w * 0.3 : w * 0.1))} ${P(x, y)}Q${P(x + w * 0.4, y - (up ? w * 0.3 : w * 0.1))} ${P(x + w, y - (up ? w * 0.5 : -w * 0.2))}" fill="none" stroke="#3a3238" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 80" width="100%" height="100%" aria-hidden="true"><g${flip ? ' transform="translate(300 0) scale(-1 1)"' : ''}>${s}</g></svg>`;
}

/** a small pleated cloth rosette with two ribbon tails, pinned to the post (cols: the rings, outside in) */
function postRosette(k, cols, tails) {
  const cx = POST_X + POST_W / 2, cy = 108, R = 9.5;
  tails.forEach((c, i) => { const sd = i ? 1 : -1; k.cut([[cx + sd * 1, cy + 2, 1], [cx + sd * 5.4, cy + 19], [cx + sd * 3.2, cy + 17.4, 1], [cx + sd * 1.4, cy + 20.6, 1], [cx + sd * -1.6, cy + 3, 1]], nyC(k, c), { smooth: false, jit: 0.1, so: 0.18, sx: 0.8, sy: 1.2 }); });
  k.raw(`<circle cx="${f(cx + 1)}" cy="${f(cy + 1.6)}" r="${f(R + 1.5)}" fill="#1f1820" opacity=".18"/>`);
  cols.forEach((c, j) => {
    const r = R + 1.5 - j * (R / cols.length);
    let d = ''; for (let i = 0; i <= 32; i++) { const a = (i / 32) * Math.PI * 2, rr = r + (i % 2 ? -0.9 : 0.4); d += `${i ? 'L' : 'M'}${P(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)}`; }
    k.raw(`<path d="${d}Z" fill="${nyC(k, c)}" stroke="${nyC(k, mix(c, '#2a1a20', 0.3))}" stroke-width=".35"/>`);
  });
  let pl = ''; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; pl += `<path d="M${P(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3)}L${P(cx + Math.cos(a) * (R + 1), cy + Math.sin(a) * (R + 1))}" stroke="#1f1820" stroke-width=".35" opacity=".22"/>`; }
  k.raw(pl);
}
const RAINBOW = ['#e0403a', '#f0903a', '#f2d24a', '#4aa05a', '#3f6fc8', '#8a4aa8'];
const PRIDE = {
  floor: () => {},
  frame: (dk, rid) => {
    // a rainbow windsock from a swivel at the middle of the beam: a short cloth tube in six bands with six long
    // streamers stirring in the breeze
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, top = y0 + 12, tw = 32, th = 34, bw = 27;
    RAINBOW.forEach((c, i) => streamer(dk, mx - bw / 2 + 1.8 + i * ((bw - 3.6) / 5), top + th - 1, 50 + ((i * 5) % 4) * 5, c, i, 4));
    dk.line([[mx, y0], [mx, top - 3]], nyC(dk, '#6a6460'), 0.9); dk.raw(`<circle cx="${f(mx)}" cy="${f(top - 4)}" r="1.6" fill="none" stroke="${nyC(dk, '#8a8480')}" stroke-width=".8"/>`);
    const tube = `M${P(mx - tw / 2, top)}Q${P(mx, top + 2)} ${P(mx + tw / 2, top)}L${P(mx + bw / 2, top + th)}Q${P(mx, top + th + 2)} ${P(mx - bw / 2, top + th)}Z`;
    dk.raw(`<path d="${tube}" transform="translate(1.2 2)" fill="#1f1820" opacity=".18"/><clipPath id="${dk.uid}pridec"><path d="${tube}"/></clipPath><g clip-path="url(#${dk.uid}pridec)">`
      + RAINBOW.map((c, i) => `<rect x="${f(mx - tw)}" y="${f(top - 2 + i * (th + 4) / 6)}" width="${tw * 2}" height="${f((th + 4) / 6 + 0.3)}" fill="${nyC(dk, c)}"/>`).join('')
      + `<rect x="${f(mx - tw / 2)}" y="${f(top)}" width="7" height="${th}" fill="#ffffff" opacity=".18"/><rect x="${f(mx + tw / 2 - 8)}" y="${f(top)}" width="8" height="${th}" fill="#1f1820" opacity=".12"/></g>`
      + `<path d="${tube}" fill="none" stroke="${nyC(dk, '#5a463a')}" stroke-width=".5"/>`
      + `<ellipse cx="${f(mx)}" cy="${f(top + 1)}" rx="${f(tw / 2)}" ry="${f(th * 0.12)}" fill="${nyC(dk, '#7a1f1c')}" stroke="${nyC(dk, '#f6f0e6')}" stroke-width="1.4"/>`);   // its open mouth: a hollow tube
    for (const s of [-1, 0, 1]) dk.line([[mx, top - 3], [mx + s * tw * 0.48, top + 1]], nyC(dk, '#6a6460'), 0.7);   // three hanging lines from the swivel to the rim
    pin(dk, mx, y0);
    // a small rainbow rosette on the post
    postRosette(dk, RAINBOW, ['#e0403a', '#8a4aa8']);
    return false;
  },
};
const US_RED = '#c0313a', US_BLUE = '#2f3f80', US_WHITE = '#f8f4ec';
const FOURTH_OF_JULY = {
  floor: () => {},
  afterLights: true,   // drawn after the porch lights, so the fan hangs in front of the string
  frame: (dk, rid) => {
    // a pleated half-round fan of bunting at the middle of the beam: a blue band of white stars at the top, then
    // white, red, white and red, folded in pleats, with a rosette at the top
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 2, R = 54, n = 16;
    const band = (r0, r1, col) => { let d = `M${P(mx - r1, y0)}`; for (let i = 0; i <= 40; i++) { const a = Math.PI - (i / 40) * Math.PI; d += `L${P(mx + Math.cos(a) * r1, y0 + Math.sin(a) * r1 * 0.9 + (i % (40 / n * 2) === 0 ? 0 : 0))}`; } d += `L${P(mx + r0, y0)}`; for (let i = 40; i >= 0; i--) { const a = Math.PI - (i / 40) * Math.PI; d += `L${P(mx + Math.cos(a) * r0, y0 + Math.sin(a) * r0 * 0.9)}`; } return `<path d="${d}Z" fill="${nyC(dk, col)}"/>`; };
    // scalloped outer edge between pleats
    let edge = `M${P(mx - R, y0)}`; for (let i = 0; i < n; i++) { const a0 = Math.PI - (i / n) * Math.PI, a1 = Math.PI - ((i + 1) / n) * Math.PI, am = (a0 + a1) / 2; edge += `Q${P(mx + Math.cos(am) * (R + 3.5), y0 + Math.sin(am) * (R + 3.5) * 0.9)} ${P(mx + Math.cos(a1) * R, y0 + Math.sin(a1) * R * 0.9)}`; } edge += 'Z';
    const id = `${dk.uid}fanc`;
    dk.raw(`<path d="${edge}" transform="translate(1.4 2.2)" fill="#1f1820" opacity=".18"/><clipPath id="${id}"><path d="${edge}"/></clipPath><g clip-path="url(#${id})">`
      + band(42, R + 5, US_RED) + band(33, 42, US_WHITE) + band(24, 33, US_RED) + band(17, 24, US_WHITE) + band(0, 17, US_BLUE));
    // the pleats: every other fold in shade, a fold line at each
    let pl = '';
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI - (i / n) * Math.PI, a1 = Math.PI - ((i + 1) / n) * Math.PI;
      if (i % 2) pl += `<path d="M${P(mx, y0)}L${P(mx + Math.cos(a0) * (R + 5), y0 + Math.sin(a0) * (R + 5) * 0.9)}L${P(mx + Math.cos(a1) * (R + 5), y0 + Math.sin(a1) * (R + 5) * 0.9)}Z" fill="#1f1820" opacity=".1"/>`;
      pl += `<path d="M${P(mx, y0)}L${P(mx + Math.cos(a0) * (R + 5), y0 + Math.sin(a0) * (R + 5) * 0.9)}" stroke="#1f1820" stroke-width=".4" opacity=".25"/>`;
    }
    // white stars on the blue
    let st = '';
    for (const [a, r] of [[0.45, 11], [1.0, 11.5], [1.57, 11], [2.14, 11.5], [2.69, 11]]) { const sx = mx + Math.cos(a) * r, sy = y0 + Math.sin(a) * r * 0.9; let d = ''; for (let j = 0; j < 10; j++) { const aa = -Math.PI / 2 + (j / 10) * Math.PI * 2, rr = j % 2 ? 0.9 : 2.1; d += `${j ? 'L' : 'M'}${P(sx + Math.cos(aa) * rr, sy + Math.sin(aa) * rr)}`; } st += `<path d="${d}Z" fill="${nyC(dk, US_WHITE)}"/>`; }
    dk.raw(pl + st + '</g>' + `<path d="${edge}" fill="none" stroke="${nyC(dk, '#7a2a30')}" stroke-width=".5"/>`);
    // a pleated rosette at the top middle
    let ro = ''; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ro += `<path d="M${P(mx, y0 + 1)}L${P(mx + Math.cos(a) * 5.4, y0 + 1 + Math.sin(a) * 5.4)}L${P(mx + Math.cos(a + 0.52) * 5.4, y0 + 1 + Math.sin(a + 0.52) * 5.4)}Z" fill="${nyC(dk, i % 2 ? US_RED : US_WHITE)}"/>`; }
    dk.raw(ro + `<circle cx="${f(mx)}" cy="${f(y0 + 1)}" r="2.2" fill="${nyC(dk, US_BLUE)}"/><circle cx="${f(mx - 0.5)}" cy="${f(y0 + 0.5)}" r=".6" fill="#ffffff" opacity=".6"/>`);
    for (const x of [mx - R + 2, mx + R - 2]) pin(dk, x, y0 + 1);
    // a red, white and blue rosette on the post
    postRosette(dk, [US_RED, US_WHITE, US_BLUE, US_WHITE], [US_RED, US_BLUE]);
    return false;
  },
};

// ── Batch 3: Wattle Day (Outback Station), the Day of the Dead (Desert Canyon), Diwali and Halloween (every home) ──
/** a sprig of golden wattle: a grey-green stem with narrow phyllodes and clusters of fluffy round yellow flowers */
function wattleSprig(k, x, y, len, ang, seed = 0) {
  const a = (ang * Math.PI) / 180, ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
  k.line([[x, y], [(x + ex) / 2 + Math.sin(a) * 3, (y + ey) / 2 - Math.cos(a) * 3], [ex, ey]], nyC(k, '#6f7a52'), 1.1, { smooth: true });
  for (let i = 1; i <= 5; i++) { const t = i / 6, px = x + (ex - x) * t, py = y + (ey - y) * t, sd = i % 2 ? 1 : -1; leafCut(k, px, py, 9, ang + sd * 38, '#7f9a6a', '#b5c49a', 0.16, { jit: 0.1, so: 0.1, sx: 0.4, sy: 0.6 }); }
  let balls = '';
  for (let i = 0; i < 9; i++) { const t = 0.35 + ((i * 37 + seed * 13) % 60) / 100, sd = ((i + seed) % 3) - 1, px = x + (ex - x) * t + Math.sin(a) * sd * 4, py = y + (ey - y) * t - Math.cos(a) * sd * 4; const r = 2 + ((i + seed) % 3) * 0.5; balls += `<circle cx="${f(px + 0.4)}" cy="${f(py + 0.7)}" r="${f(r)}" fill="#1f1820" opacity=".16"/><circle cx="${f(px)}" cy="${f(py)}" r="${f(r)}" fill="${nyC(k, i % 3 ? '#f4c62a' : '#f8d850')}" stroke="${nyC(k, '#d49a12')}" stroke-width=".35" stroke-dasharray=".6 .5"/>`; }
  k.raw(balls);
}
const WATTLE_DAY = {
  floor: () => {},
  frame: (dk, rid) => {
    // a generous bunch of golden wattle hung head-down from the middle of the beam to dry, tied with twine and a bow
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, ty = y0 + 14;
    dk.line([[mx, y0], [mx, ty]], nyC(dk, '#b89a6e'), 1, { sh: true });
    const sprigs = [[-150, 44], [-120, 52], [-100, 60], [-80, 58], [-60, 52], [-30, 44], [-132, 40], [-48, 40], [-90, 46]];
    sprigs.forEach(([ang, len], i) => wattleSprig(dk, mx + (i % 3 - 1) * 1.2, ty + 2, len, -ang, i));
    dk.rect(mx - 3.2, ty - 1, 6.4, 5, nyC(dk, '#c9ab7a'), { jit: 0.2, sh: false });
    for (const yy of [ty + 0.6, ty + 2.6]) dk.line([[mx - 3.4, yy], [mx + 3.4, yy]], nyC(dk, '#8a6c46'), 0.6);
    bow(dk, mx, ty + 1, 0.6, '#3f7a4a');
    pin(dk, mx, y0);
    return false;
  },
};

// Day of the Dead: papel picado, cut tissue-paper flags in bright colours on a string across the middle of the beam, and
// a marigold garland on the post
const PICADO = ['#e0407a', '#f0902a', '#7a4ac8', '#2aa0a0', '#f2c43a', '#e04a3a', '#4a8ad8'];
function picadoFlag(k, x, y, w, h, col, i) {
  const id = `${k.uid}pp${i}`, d = mix(col, '#2a1a20', 0.25);
  // a scalloped bottom edge, and holes cut in a pattern: a flower in the middle, a border of little diamonds
  let edge = `M${P(x, y)}L${P(x + w, y)}L${P(x + w, y + h)}`; for (let j = 6; j > 0; j--) edge += `Q${P(x + (j - 0.5) * w / 6, y + h + 2.4)} ${P(x + (j - 1) * w / 6, y + h)}`; edge += 'Z';
  let holes = '';
  const cx = x + w / 2, cy = y + h * 0.52;
  for (let p = 0; p < 6; p++) { const a = (p / 6) * Math.PI * 2; holes += `<ellipse cx="${f(cx + Math.cos(a) * w * 0.15)}" cy="${f(cy + Math.sin(a) * w * 0.15)}" rx="${f(w * 0.08)}" ry="${f(w * 0.045)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(cx + Math.cos(a) * w * 0.15)} ${f(cy + Math.sin(a) * w * 0.15)})"/>`; }
  holes += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(w * 0.06)}"/>`;
  for (let j = 0; j < 5; j++) { const hx = x + w * (0.15 + j * 0.175), hy = y + h * 0.15; holes += `<path d="M${P(hx, hy - 1.3)}L${P(hx + 1.3, hy)}L${P(hx, hy + 1.3)}L${P(hx - 1.3, hy)}Z"/>`; }
  for (const sx of [0.14, 0.86]) holes += `<path d="M${P(x + w * sx, y + h * 0.4)}l1.4 3l-1.4 3l-1.4 -3Z"/>`;
  k.raw(`<mask id="${id}"><rect x="${f(x - 2)}" y="${f(y - 2)}" width="${f(w + 4)}" height="${f(h + 6)}" fill="#fff"/><g fill="#000">${holes}</g></mask>`
    + `<path d="${edge}" transform="translate(1 1.6)" fill="#1f1820" opacity=".16" mask="url(#${id})"/>`
    + `<path d="${edge}" fill="${nyC(k, col)}" stroke="${nyC(k, d)}" stroke-width=".35" mask="url(#${id})"/>`);
}
function marigold(k, x, y, s) {
  let p = '';
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + r * 0.35, rr = s * (0.5 - r * 0.14); p += `<circle cx="${f(x + Math.cos(a) * rr)}" cy="${f(y + Math.sin(a) * rr)}" r="${f(s * 0.22)}" fill="${nyC(k, ['#e8742a', '#f0902a', '#f6b03a'][r])}"/>`; }
  k.raw(`<circle cx="${f(x + 0.5)}" cy="${f(y + 0.9)}" r="${f(s * 0.68)}" fill="#1f1820" opacity=".16"/>` + p + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.14)}" fill="${nyC(k, '#c8561a')}"/>`);
}
/** a ruffled pom-pom marigold head seen side on: rings of frilled petals, darker inside */
function ruffledMarigold(k, x, y, s, col) {
  const d = mix(col, '#8a2a10', 0.35), l = mix(col, '#fff0b0', 0.3);
  let p = `<circle cx="${f(x + 0.6)}" cy="${f(y + 1)}" r="${f(s * 0.55)}" fill="#1f1820" opacity=".18"/>`;
  for (let r = 0; r < 3; r++) { const rr = s * (0.52 - r * 0.15); let dd = ''; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 2, q = rr * (i % 2 ? 0.84 : 1.04); dd += `${i ? 'L' : 'M'}${P(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.92)}`; } p += `<path d="${dd}Z" fill="${nyC(k, [col, mix(col, d, 0.4), l][r])}" stroke="${nyC(k, d)}" stroke-width=".35"/>`; }
  k.raw(p + `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 0.08)}" fill="${nyC(k, d)}"/>`);
}
const DAY_OF_THE_DEAD = {
  afterLights: true,   // the flags hang in front of the porch lights
  floor: () => {},
  frame: (dk, rid) => {
    const [ax, bx] = nyEnds(rid), y0 = NY_PIN_Y + 3, n = 7, pts = swagPts([ax - 6, y0], [bx + 6, y0], 9, 28);
    dk.line(pts, nyC(dk, '#f6f0e6'), 0.7, { smooth: true });
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, [x, y] = atSwag(pts, t), w = 24, h = 28; dk.raw(`<g class="hol-sway" style="transform-origin:${f(x)}px ${f(y)}px;--hd:-${f(i * 0.6)}s;--ht:${f(3.4 + (i % 3) * 0.4)}s">`); picadoFlag(dk, x - w / 2, y, w, h, PICADO[i % PICADO.length], i); dk.raw('</g>'); }
    for (const x of [ax - 6, bx + 6]) pin(dk, x, y0);
    // a short garland of marigolds hung down the post
    const cx = POST_X + POST_W / 2;
    pin(dk, cx, 88);
    const bottom = RAIL_Y - 4, n2 = Math.round((bottom - 96) / 7.5) + 1, step = (bottom - 96) / (n2 - 1);
    for (let i = 0; i < n2; i++) ruffledMarigold(dk, cx + (i % 2 ? 2 : -2), 96 + i * step, 10.5, i % 2 ? '#f2a42a' : '#e8682a');
    return false;
  },
};

// Diwali: an akash kandil, a paper star lantern with long paper tails, at the middle of the beam, glowing from inside at
// dusk and night; a small brass oil lamp hanging on the post, its flame flickering
function starPts(cx, cy, r1, r2, n = 8) { const p = []; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r2 : r1; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; }
const DIWALI_ART = {
  floor: () => {},
  frame: (dk, rid, lit) => {
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, cy = y0 + 40, R = 28, glow = lit;
    dk.line([[mx, y0], [mx, cy - R]], nyC(dk, '#c8322a'), 1, { sh: true });
    // the tails: strips of gold and magenta paper hanging below
    const tails = ['#d9a93a', '#c8327a', '#f0902a', '#d9a93a', '#c8327a'];
    tails.forEach((c, i) => streamer(dk, mx - 10 + i * 5, cy + R * 0.55, 36 + ((i * 7) % 3) * 7, c, i, 2.8));
    if (glow) dk.glow(mx, cy, 70, '#ffb84a', dk.tod === 'night' ? 0.55 : 0.4);
    const outer = starPts(mx, cy, R, R * 0.56), inner = starPts(mx, cy, R * 0.6, R * 0.34);
    const dO = 'M' + outer.map(([x, y]) => P(x, y)).join('L') + 'Z', dI = 'M' + inner.map(([x, y]) => P(x, y)).join('L') + 'Z';
    const paper = glow ? '#ffb02e' : '#e8562a', paper2 = glow ? '#ffe08a' : '#f2c43a';
    dk.raw(`<path d="${dO}" transform="translate(1.2 2)" fill="#1f1820" opacity=".18"/>`
      + `<g class="${glow ? 'hol-flicker' : ''}"><path d="${dO}" fill="${glow ? paper : nyC(dk, paper)}" stroke="${nyC(dk, '#8a2a1a')}" stroke-width=".7"/>`
      + `<path d="${dI}" fill="${glow ? paper2 : nyC(dk, paper2)}" stroke="${nyC(dk, '#b8661a')}" stroke-width=".5"/></g>`
      // each point folded down its ridge: one half in shade, so the star reads as folded paper
      + outer.map(([x, y], i) => i % 2 ? '' : `<path d="M${P(mx, cy)}L${P(x, y)}L${P(...outer[(i + 1) % outer.length])}Z" fill="#5a1a10" opacity="${glow ? '.16' : '.22'}"/><path d="M${P(mx, cy)}L${P(x, y)}" stroke="${glow ? '#fff2c0' : nyC(dk, '#fbe0a0')}" stroke-width=".6" opacity=".7"/>`).join(''));
    pin(dk, mx, y0);
    // a clay oil lamp on a little wooden shelf on the post, its flame flickering
    const sx = POST_X - 10, sy = 124;
    dk.rect(sx - 4, sy, POST_W / 2 + 18, 3.2, nyC(dk, '#8a6440'), { jit: 0.1 });
    dk.line([[sx + 2, sy + 3], [POST_X + 1, sy + 12]], nyC(dk, '#6e4e32'), 1.6);
    const lx = sx + 6, ly = sy;
    if (glow) dk.glow(lx, ly - 6, 30, '#ffc060', 0.6);
    dk.raw(`<path d="M${P(lx - 9, ly - 4)}Q${P(lx - 5, ly - 2.6)} ${P(lx - 3, ly - 5)}L${P(lx + 7, ly - 5)}Q${P(lx + 7, ly)} ${P(lx + 1, ly)}L${P(lx - 3, ly)}Q${P(lx - 7, ly - 0.6)} ${P(lx - 9, ly - 4)}Z" fill="${nyC(dk, '#b8562a')}" stroke="${nyC(dk, '#6e2e14')}" stroke-width=".5"/>`
      + `<path d="M${P(lx - 3, ly - 5)}L${P(lx + 7, ly - 5)}" stroke="${nyC(dk, '#f2c43a')}" stroke-width=".9"/><path d="M${P(lx - 1, ly - 2.4)}L${P(lx + 5, ly - 2.4)}" stroke="${nyC(dk, '#f2c43a')}" stroke-width=".6" stroke-dasharray="1 1"/>`
      + `<g class="hol-flame" style="transform-origin:${f(lx - 8)}px ${f(ly - 4)}px"><path d="M${P(lx - 8, ly - 14)}Q${P(lx - 4.6, ly - 8)} ${P(lx - 8, ly - 4.4)}Q${P(lx - 11.4, ly - 8)} ${P(lx - 8, ly - 14)}Z" fill="#ffb02e"/><path d="M${P(lx - 8, ly - 10.5)}Q${P(lx - 6.4, ly - 7)} ${P(lx - 8, ly - 5)}Q${P(lx - 9.6, ly - 7)} ${P(lx - 8, ly - 10.5)}Z" fill="#fff2b0"/></g>`);
    return false;
  },
};

// Halloween: a round paper pumpkin lantern with a cut face at the middle of the beam, lit from inside after dark (its
// light flickers), and two cut-paper bats hung on threads either side
function paperBat(k, x, y, s, rot = 0) {
  const d = 'M0 -.08C.1 -.14 .18 -.1 .22 -.02C.3 -.16 .44 -.2 .56 -.12C.5 -.04 .52 .06 .48 .12C.4 .06 .32 .08 .28 .16C.2 .08 .1 .1 0 .14C-.1 .1 -.2 .08 -.28 .16C-.32 .08 -.4 .06 -.48 .12C-.52 .06 -.5 -.04 -.56 -.12C-.44 -.2 -.3 -.16 -.22 -.02C-.18 -.1 -.1 -.14 0 -.08Z';
  const night = k.tod === 'night' || k.tod === 'dusk';   // after dark a bat is cut from a lighter grey paper, so it stays apart from the night sky
  k.raw(`<g transform="translate(${P(x, y)}) rotate(${f(rot)}) scale(${f(s)})"><path d="${d}" transform="translate(.03 .05)" fill="#1f1820" opacity=".2"/><path d="${d}" fill="${night ? '#4a4258' : nyC(k, '#2a2430')}" stroke="${nyC(k, '#5a4a60')}" stroke-width="${f(0.5 / s)}"/>`
    + `<path d="M-.06 -.09L-.05 -.17L-.02 -.1ZM.06 -.09L.05 -.17L.02 -.1Z" fill="${nyC(k, '#2a2430')}"/><circle cx="-.03" cy="-.04" r=".016" fill="#f2c43a"/><circle cx=".03" cy="-.04" r=".016" fill="#f2c43a"/></g>`);
}
const HALLOWEEN = {
  floor: () => {},
  frame: (dk, rid, lit) => {
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, cy = y0 + 32, R = 21, glow = lit;
    dk.line([[mx, y0], [mx, cy - R * 0.8]], nyC(dk, '#3a3430'), 0.9, { sh: true });
    // the bats on their threads
    for (const [u, drop, s, r] of [[-0.62, 26, 28, -10], [0.6, 40, 24, 12]]) { const x = mx + u * (bx - ax) / 2; pin(dk, x, y0); dk.line([[x, y0], [x, y0 + drop]], nyC(dk, '#d8d0c4'), 0.5); dk.raw(`<g class="hol-sway" style="transform-origin:${f(x)}px ${f(y0)}px;--ht:4.2s;--hd:-${f(u * 2 + 2)}s">`); paperBat(dk, x, y0 + drop + 2, s, r); dk.raw('</g>'); }
    if (glow) dk.raw(`<g class="hol-flicker">`), dk.glow(mx, cy, 64, '#ffa040', dk.tod === 'night' ? 0.5 : 0.38), dk.raw('</g>');
    // the pumpkin: a squat orange paper ball in ribs, a green-black cap and a curl of stem
    const body = `<ellipse cx="${f(mx)}" cy="${f(cy)}" rx="${f(R * 1.12)}" ry="${f(R * 0.9)}"/>`;
    dk.raw(`<ellipse cx="${f(mx + 1.2)}" cy="${f(cy + 2)}" rx="${f(R * 1.12)}" ry="${f(R * 0.9)}" fill="#1f1820" opacity=".18"/>`
      + `<g fill="${glow ? '#f59a2e' : nyC(dk, '#e8742a')}" stroke="${nyC(dk, '#a8481a')}" stroke-width=".7">${body}</g>`);
    // ribbed like a real paper lantern: lobes in turn lighter and in shade, with a highlight on the near ones
    { const us = [-1, -0.72, -0.4, 0, 0.4, 0.72, 1], lobe = (a, b) => `M${P(mx + a * R * 0.5, cy - R * 0.86)}Q${P(mx + a * R * 1.3, cy)} ${P(mx + a * R * 0.5, cy + R * 0.86)}L${P(mx + b * R * 0.5, cy + R * 0.86)}Q${P(mx + b * R * 1.3, cy)} ${P(mx + b * R * 0.5, cy - R * 0.86)}Z`;
      for (let i = 0; i < us.length - 1; i++) dk.raw(`<path d="${lobe(us[i], us[i + 1])}" fill="${i % 2 ? '#7a2a0a' : '#fff0c0'}" opacity="${i % 2 ? (glow ? 0.12 : 0.16) : (glow ? 0.2 : 0.14)}"/>`);
      for (const u of us.slice(1, -1)) dk.raw(`<path d="M${P(mx + u * R * 0.5, cy - R * 0.86)}Q${P(mx + u * R * 1.3, cy)} ${P(mx + u * R * 0.5, cy + R * 0.86)}" fill="none" stroke="${nyC(dk, '#a8481a')}" stroke-width=".7"/>`); }
    // the cut face, lit from inside after dark
    const face = glow ? '#fff0a0' : nyC(dk, '#3a2418');
    dk.raw(`<path d="M${P(mx - 11, cy - 4)}L${P(mx - 5, cy - 10)}L${P(mx - 3, cy - 2)}ZM${P(mx + 11, cy - 4)}L${P(mx + 5, cy - 10)}L${P(mx + 3, cy - 2)}ZM${P(mx - 1.6, cy)}L${P(mx, cy - 3)}L${P(mx + 1.6, cy)}Z`
      + `M${P(mx - 13, cy + 4)}Q${P(mx, cy + 15)} ${P(mx + 13, cy + 4)}L${P(mx + 8, cy + 6)}L${P(mx + 6, cy + 9)}L${P(mx + 3, cy + 6.5)}L${P(mx, cy + 9.5)}L${P(mx - 3, cy + 6.5)}L${P(mx - 6, cy + 9)}L${P(mx - 8, cy + 6)}Z" fill="${face}" class="${glow ? 'hol-flicker' : ''}"/>`);
    dk.raw(`<path d="M${P(mx - 7, cy - R * 0.82)}Q${P(mx, cy - R * 1.02)} ${P(mx + 7, cy - R * 0.82)}L${P(mx + 4, cy - R * 0.72)}L${P(mx - 4, cy - R * 0.72)}Z" fill="${nyC(dk, '#3a4a2a')}"/>`
      + `<path d="M${P(mx, cy - R * 0.92)}q1 -5 5 -5" fill="none" stroke="${nyC(dk, '#5a6a3a')}" stroke-width="1.6" stroke-linecap="round"/>`);
    pin(dk, mx, y0);
    return false;
  },
};
/** Halloween's fly-bys: a few bats flapping across at dusk and night, or (rare, at night) a witch on her broom
 *  (viewBox 0 0 120 50, heading right; flip heads left). Their wings flap in CSS (hol-flap). */
/** Where the night moon sits on a home's porch, as fractions of the scene ({x, y}) (Halloween's witch crosses it). */
export function moonSpot(regionId) { const R = REGION[regionId] || REGION.eastern_backyard; return { x: ((R.sunX || 282) - 4) / W, y: (R.sunY || 80) / H }; }
export function batsSVG({ flip = false, seed = 1 } = {}) {
  const r = rngFrom('bats|' + seed);
  let s = '';
  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 26 + (r() - 0.5) * 10, y = 18 + (r() - 0.5) * 22, w = 7 + r() * 3;
    // a bat: a small body with two ears, each wing a stretched arm whose trailing edge dips in three scallops
    const wing = (sd) => `M${P(x + sd * w * 0.12, y - w * 0.04)}Q${P(x + sd * w * 0.5, y - w * 0.62)} ${P(x + sd * w * 1.1, y - w * 0.36)}`
      + `Q${P(x + sd * w * 0.98, y - w * 0.06)} ${P(x + sd * w * 0.86, y + w * 0.12)}Q${P(x + sd * w * 0.74, y - w * 0.04)} ${P(x + sd * w * 0.56, y + w * 0.08)}Q${P(x + sd * w * 0.42, y - w * 0.04)} ${P(x + sd * w * 0.26, y + w * 0.14)}Z`;
    s += `<g class="hol-flap" style="transform-origin:${f(x)}px ${f(y)}px;animation-delay:-${f(r() * 0.3)}s" fill="#2a2430"><path d="${wing(-1)}"/><path d="${wing(1)}"/>`
      + `<ellipse cx="${f(x)}" cy="${f(y + w * 0.04)}" rx="${f(w * 0.17)}" ry="${f(w * 0.26)}"/><path d="M${P(x - w * 0.13, y - w * 0.12)}L${P(x - w * 0.1, y - w * 0.38)}L${P(x - w * 0.02, y - w * 0.16)}ZM${P(x + w * 0.13, y - w * 0.12)}L${P(x + w * 0.1, y - w * 0.38)}L${P(x + w * 0.02, y - w * 0.16)}Z"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 50" width="100%" height="100%" aria-hidden="true"><g${flip ? ' transform="translate(120 0) scale(-1 1)"' : ''}>${s}</g></svg>`;
}
export function witchSVG({ flip = false } = {}) {
  // a black cut-paper silhouette: a witch in a pointed hat on a broom, her cloak streaming behind, a cat on the bristles
  const s = '<path d="M8 34L100 26" stroke="#2a2430" stroke-width="2.2" stroke-linecap="round"/>'
    + '<path d="M2 30Q8 28 14 33Q8 40 1 40Q5 36 2 30Z" fill="#2a2430"/>'
    + '<path d="M18 30Q16 26 19 24Q22 22 21 27Q21 29 18 30Z" fill="#2a2430"/><path d="M18.5 24.6L18 21.5L20 23.6ZM20.6 23.4L21.6 20.8L22 23.8Z" fill="#2a2430"/>'
    + '<path d="M44 30Q38 14 52 10Q62 9 64 20Q66 28 60 30Z" fill="#2a2430"/>'
    + '<path d="M50 12Q30 14 20 22Q34 20 46 22Z" fill="#2a2430"/>'
    + '<circle cx="60" cy="9" r="4.4" fill="#2a2430"/><path d="M48 5.6Q60 2.6 74 4.4Q61 6.6 48 5.6Z" fill="#2a2430"/><path d="M55 4.6Q57 -4 52 -11Q61 -4 64 4Z" fill="#2a2430"/>'
    + '<path d="M62 22L74 27L72 29L60 26Z" fill="#2a2430"/><path d="M57 29L62 38L65 37" stroke="#2a2430" stroke-width="2" fill="none" stroke-linecap="round"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -12 108 54" width="100%" height="100%" aria-hidden="true"><g${flip ? ' transform="translate(104 0) scale(-1 1)"' : ''}>${s}</g></svg>`;
}

// ── Batch 4: Bonfire Night (English Hedgerow), Thanksgiving (the US homes) and Hanukkah (every home, off at first) ──
const BONFIRE_NIGHT = {
  floor: () => {},
  frame: (dk, rid, lit) => {
    // an old tin storm lantern with a candle, hung on a hook from the middle of the beam, lit after dark, and sparklers
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, top = y0 + 32, w = 32, h = 44, glow = lit;
    dk.line([[mx, y0], [mx, top - 6]], nyC(dk, '#4a4440'), 1);
    dk.raw(`<path d="M${P(mx - 10, top)}Q${P(mx, top - 16)} ${P(mx + 10, top)}" fill="none" stroke="${nyC(dk, '#4a4440')}" stroke-width="1.5"/>`);
    if (glow) dk.glow(mx, top + h * 0.55, 60, '#ffc060', dk.tod === 'night' ? 0.55 : 0.4);
    const tin = nyC(dk, '#5a5650'), tinL = nyC(dk, '#8a857c'), glass = glow ? '#ffe9a8' : nyC(dk, '#c9d6d8');
    dk.raw(`<path d="M${P(mx - w / 2 - 1, top + 5)}L${P(mx + w / 2 + 1, top + 5)}L${P(mx + w / 2 - 3, top)}L${P(mx - w / 2 + 3, top)}Z" fill="${tin}"/>`
      + `<rect x="${f(mx - w / 2)}" y="${f(top + 5)}" width="${w}" height="${f(h - 10)}" rx="2" fill="${glass}" opacity="${glow ? 1 : 0.85}"/>`
      + `<path d="M${P(mx - w / 2 + 1, top + 6)}L${P(mx - w / 2 + 1, top + h - 6)}" stroke="#ffffff" stroke-width="1.4" opacity=".5"/>`
      + `<rect x="${f(mx - 2.4)}" y="${f(top + h * 0.48)}" width="4.8" height="${f(h * 0.3)}" fill="${nyC(dk, '#f3ead8')}"/>`
      + `<g class="${glow ? 'hol-flame' : ''}" style="transform-origin:${f(mx)}px ${f(top + h * 0.48)}px"><path d="M${P(mx, top + h * 0.26)}Q${P(mx + 3, top + h * 0.4)} ${P(mx, top + h * 0.48)}Q${P(mx - 3, top + h * 0.4)} ${P(mx, top + h * 0.26)}Z" fill="${glow ? '#ffb02e' : '#f0a040'}"/></g>`
      + `<rect x="${f(mx - w / 2 - 2)}" y="${f(top + h - 5)}" width="${w + 4}" height="5" rx="1.5" fill="${tin}"/>`
      + [-1, 1].map((s) => `<path d="M${P(mx + s * (w / 2 - 1), top + 5)}L${P(mx + s * (w / 2 - 1), top + h - 5)}" stroke="${nyC(dk, '#3a3430')}" stroke-width="3.2"/><path d="M${P(mx + s * (w / 2 - 1.6), top + 6)}L${P(mx + s * (w / 2 - 1.6), top + h - 6)}" stroke="${tinL}" stroke-width=".7" opacity=".7"/>`).join('')
      + `<path d="M${P(mx - w / 2 - 1, top + 5)}L${P(mx + w / 2 + 1, top + 5)}" stroke="${nyC(dk, '#3a3430')}" stroke-width="1.4"/>`);
    pin(dk, mx, y0);
    // a little tin pail of sand on a shelf on the post with three sparklers stood in it; after dusk one is lit and crackles
    const sx = POST_X - 10, sy = 124, px = sx + 5, sparkOn = dk.tod === 'dusk' || dk.tod === 'night';
    dk.rect(sx - 4, sy, POST_W / 2 + 18, 3.2, nyC(dk, '#8a6440'), { jit: 0.1 });
    dk.line([[sx + 2, sy + 3], [POST_X + 1, sy + 12]], nyC(dk, '#6e4e32'), 1.6);
    const wires = [[-3.2, -26, -8], [0.4, -30, 2], [3.4, -24, 10]];   // [foot x, height, lean] of each sparkler
    let sp = '';
    wires.forEach(([fx, ht, lean], i) => {
      const tx = px + fx + lean * 0.3, ty = sy - 9 + ht * 0.62;
      sp += `<path d="M${P(px + fx, sy - 7)}L${P(tx, ty)}" stroke="${nyC(dk, '#7a7a7a')}" stroke-width=".7"/>`;
      if (!(sparkOn && i === 1)) sp += `<path d="M${P(px + fx + (tx - px - fx) * 0.45, sy - 7 + (ty - sy + 7) * 0.45)}L${P(tx, ty)}" stroke="${nyC(dk, '#5a5450')}" stroke-width="1.6" stroke-linecap="round"/>`;
    });
    dk.raw(sp + `<path d="M${P(px - 6, sy - 9)}L${P(px + 6, sy - 9)}L${P(px + 5, sy)}L${P(px - 5, sy)}Z" fill="${nyC(dk, '#9a9890')}" stroke="${nyC(dk, '#4a4844')}" stroke-width=".5"/>`
      + `<path d="M${P(px - 6, sy - 9)}L${P(px + 6, sy - 9)}" stroke="${nyC(dk, '#c8c6bc')}" stroke-width=".9"/><path d="M${P(px - 5.6, sy - 5)}L${P(px + 5.6, sy - 5)}" stroke="${nyC(dk, '#6a6862')}" stroke-width=".5"/>`);
    if (sparkOn) {
      const [, ht, lean] = wires[1], cx = px + 0.4 + lean * 0.3, cy = sy - 9 + ht * 0.62;
      dk.glow(cx, cy, 22, '#fff0b0', 0.55);
      const rays = (seed, n, r0, r1) => { const rnd = rngFrom('spark' + seed); let d = ''; for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, a1 = r0 + rnd() * (r1 - r0); d += `M${P(cx + Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2)}L${P(cx + Math.cos(a) * a1, cy + Math.sin(a) * a1)}`; if (rnd() < 0.5) { const b = a + (rnd() - 0.5) * 1.2; d += `M${P(cx + Math.cos(a) * a1 * 0.7, cy + Math.sin(a) * a1 * 0.7)}L${P(cx + Math.cos(a) * a1 * 0.7 + Math.cos(b) * 2.4, cy + Math.sin(a) * a1 * 0.7 + Math.sin(b) * 2.4)}`; } } return d; };
      dk.raw(`<g class="hol-crackle"><path d="${rays(1, 14, 5, 9)}" stroke="#fff6d0" stroke-width=".55" stroke-linecap="round"/><path d="${rays(2, 8, 3, 6)}" stroke="#ffd060" stroke-width=".7" stroke-linecap="round"/></g>`
        + `<g class="hol-crackle hol-crackle-b"><path d="${rays(3, 14, 5, 9)}" stroke="#fff6d0" stroke-width=".55" stroke-linecap="round"/><path d="${rays(4, 8, 3, 6)}" stroke="#ffd060" stroke-width=".7" stroke-linecap="round"/></g>`
        + `<circle cx="${f(cx)}" cy="${f(cy)}" r="1.5" fill="#ffffff"/>`);
    }
    return false;
  },
};

/** an ear of dried flint corn in its peeled-back husks, hanging tip down from (x, y): a teardrop cob, round at the top,
 * packed with rows of kernels, the husks fanned up behind it from the tie */
function cornEar(k, x, y, len, rot, cols) {
  const L = len, hw = (v) => (v < 0.4 ? 0.19 * L * Math.sqrt(Math.max(0, 1 - ((0.4 - v) / 0.2) ** 2)) : 0.19 * L * Math.pow(Math.max(0, (1 - v) / 0.6), 0.75));
  const cob = `M${f(-0.19 * L)} ${f(0.4 * L)}C${f(-0.19 * L)} ${f(0.16 * L)} ${f(0.19 * L)} ${f(0.16 * L)} ${f(0.19 * L)} ${f(0.4 * L)}C${f(0.19 * L)} ${f(0.66 * L)} ${f(0.08 * L)} ${f(0.9 * L)} 0 ${f(L)}C${f(-0.08 * L)} ${f(0.9 * L)} ${f(-0.19 * L)} ${f(0.66 * L)} ${f(-0.19 * L)} ${f(0.4 * L)}Z`;
  const r = 0.034 * L, dv = 0.062, du = 0.072 * L;
  let kern = '', n = 0;
  for (let row = 0, v = 0.25; v < 0.96; row++, v += dv) {
    const half = hw(v) - r * 0.7, off = row % 2 ? du / 2 : 0;
    for (let u = -Math.floor((half + off) / du) * du + off; u <= half; u += du) { if (Math.abs(u) > half) continue; const sh = 0.75 + 0.25 * Math.sqrt(Math.max(0, 1 - (u / (hw(v) || 1)) ** 2)); kern += `<ellipse cx="${f(u)}" cy="${f(v * L)}" rx="${f(r * sh)}" ry="${f(r * 0.85)}" fill="${nyC(k, cols[(n++ * 7 + row * 3) % cols.length])}"/>`; }
  }
  const husk = (s, sp) => `M0 ${f(0.2 * L)}Q${f(s * L * (0.3 + sp))} ${f(0.1 * L)} ${f(s * L * (0.22 + sp))} ${f(-0.62 * L)}Q${f(s * L * 0.08)} ${f(-0.2 * L)} 0 ${f(0.2 * L)}Z`;
  const hk = (s, sp, c) => `<path d="${husk(s, sp)}" fill="${nyC(k, c)}" stroke="${nyC(k, '#a8905a')}" stroke-width=".45"/><path d="M0 ${f(0.18 * L)}Q${f(s * L * (0.14 + sp * 0.6))} ${f(-0.1 * L)} ${f(s * L * (0.2 + sp))} ${f(-0.56 * L)}" fill="none" stroke="${nyC(k, '#b89a62')}" stroke-width=".4" opacity=".7"/>`;
  k.raw(`<g transform="translate(${P(x, y)}) rotate(${f(rot)})">` + hk(-1, 0.06, '#d9c08a') + hk(1, 0.06, '#e6d09a') + hk(0.35, -0.12, '#efdcaa')
    + `<path d="${cob}" transform="translate(.7 1.2)" fill="#1f1820" opacity=".18"/><path d="${cob}" fill="${nyC(k, mix(cols[0], '#3a2a20', 0.35))}"/>${kern}</g>`);
}
const CORN = [['#b8402a', '#e8a02a', '#7a2a4a', '#f2d06a'], ['#e8b84a', '#c8682a', '#f2d88a', '#8a3a2a'], ['#6a2a5a', '#c8402a', '#e8c06a', '#3a2a4a']];
const THANKSGIVING = {
  floor: () => {},
  afterLights: true,   // the husks fan up past the porch lights, so the bundle hangs in front of them
  frame: (dk, rid) => {
    // three ears of dried flint corn tied in a bundle by their husks, with a few oak leaves, hung from the middle of the beam
    const [ax, bx] = nyEnds(rid), mx = (ax + bx) / 2, y0 = NY_PIN_Y + 4, ty = y0 + 26;
    dk.line([[mx, y0], [mx, ty + 22]], nyC(dk, '#a8905a'), 1.1, { sh: true });
    for (const [a, c] of [[200, '#b8562a'], [330, '#c8842a'], [250, '#8a4a2a'], [295, '#d9a03a']]) leafCut(dk, mx + Math.cos((a * Math.PI) / 180) * 7, ty + 27 + Math.sin((a * Math.PI) / 180) * 2, 13, a + 180, c, mix(c, '#fff0c0', 0.4), 0.38, { jit: 0.2, so: 0.14, sx: 0.5, sy: 0.8 });
    cornEar(dk, mx - 5, ty + 16, 46, 22, CORN[0]); cornEar(dk, mx + 5, ty + 16, 46, -22, CORN[2]); cornEar(dk, mx, ty + 17, 52, 0, CORN[1]);
    dk.rect(mx - 5, ty + 22, 10, 5, nyC(dk, '#c9a86a'), { jit: 0.2, sh: false }); bow(dk, mx, ty + 24, 0.6, '#b8562a');
    pin(dk, mx, y0);
    return false;
  },
};
/** Bonfire Night: a bonfire far off in the view, glowing after dusk with its flames dancing and a few sparks rising; set
 *  in open ground in each of the English Hedgerow's views (a field, the village green, the beach) */
const BONFIRE_SPOT = { english_hedgerow: [92, 204], hedgerow_village: [312, 262], hedgerow_seaside: [62, 310] };
function bonfireFxSVG(timeOfDay, view) {
  const tod = pickTime(timeOfDay);
  if (tod !== 'dusk' && tod !== 'night') return '';
  const [x, y] = BONFIRE_SPOT[view] || BONFIRE_SPOT.english_hedgerow, s = 1;
  const flame = (dx, h, w, c) => `M${P(x + dx - w, y - 1)}Q${P(x + dx - w * 0.8, y - h * 0.6)} ${P(x + dx, y - h)}Q${P(x + dx + w * 0.8, y - h * 0.6)} ${P(x + dx + w, y - 1)}Z`;
  const rnd = rngFrom('bonfire|sparks');
  let sparks = '';
  for (let i = 0; i < 6; i++) { const dx = (rnd() - 0.5) * 8, t = 1.6 + rnd() * 1.4; sparks += `<circle class="bn-spark" cx="${f(x + dx)}" cy="${f(y - 8)}" r="${f(0.5 + rnd() * 0.4)}" fill="#ffd27a" style="--t:${f(t)}s;--d:-${f(rnd() * t)}s;--x:${f((rnd() - 0.4) * 10)}px"/>`; }
  const css = `.bn-fire{transform-box:fill-box;transform-origin:50% 100%;animation:bn-fire .7s ease-in-out infinite alternate}.bn-fire2{animation-duration:.53s;animation-delay:-.3s}`
    + `@keyframes bn-fire{from{transform:scale(1,1) skewX(-5deg)}to{transform:scale(.86,1.16) skewX(5deg)}}`
    + `.bn-spark{animation:bn-spark var(--t) linear var(--d) infinite}@keyframes bn-spark{from{transform:translate(0,0);opacity:1}to{transform:translate(var(--x),-22px);opacity:0}}`
    + `@media (prefers-reduced-motion: reduce){.bn-fire,.bn-spark{animation:none}}`;
  void s;
  return `${svgOpen('season-fx', ' style="display:block;pointer-events:none"')}<style>${css}</style>`
    + `<defs><radialGradient id="bnGlow"><stop offset="0" stop-color="#ffb04a" stop-opacity=".55"/><stop offset=".45" stop-color="#ff8a2a" stop-opacity=".22"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient></defs>`
    + `<ellipse cx="${f(x)}" cy="${f(y - 5)}" rx="30" ry="22" fill="url(#bnGlow)"/>`
    + `<path d="M${P(x - 7, y)}L${P(x + 6, y - 2.4)}M${P(x + 7, y)}L${P(x - 6, y - 2.4)}M${P(x - 4, y + 0.6)}L${P(x + 1, y - 6)}M${P(x + 4, y + 0.6)}L${P(x - 1, y - 6)}" stroke="#2a1c16" stroke-width="1.5" stroke-linecap="round"/>`
    + `<path class="bn-fire" d="${flame(0, 13, 4.6, 0)}" fill="#ff8a2a"/><path class="bn-fire bn-fire2" d="${flame(0.4, 8.5, 2.8, 0)}" fill="#ffd45a"/>`
    + sparks + `</svg>`;
}
/** Thanksgiving's tumbling leaves (an overlay like the Valentine petals) */
function leavesFxSVG(timeOfDay) {
  const tod = pickTime(timeOfDay), m = MOOD[tod], tint = (c) => mix(mix(c, m.c1, m.a1 * 0.7), m.c2, m.a2 * 0.7);
  const rnd = rngFrom('thanksgiving|fx'), cols = ['#c8562a', '#e0902a', '#a83a2a', '#d9a83a'];
  const LEAF = 'M0 -.5C.18 -.3 .34 -.28 .3 -.06C.44 0 .4 .18 .2 .2C.14 .36 0 .44 0 .5C0 .44 -.14 .36 -.2 .2C-.4 .18 -.44 0 -.3 -.06C-.34 -.28 -.18 -.3 0 -.5Z';
  let body = '';
  for (let i = 0; i < 9; i++) {
    const x = rnd() * W, y = rnd() * (H - 40), t = 12 + rnd() * 8, dx = (rnd() - 0.2) * 110, s = 9 + rnd() * 4;
    body += `<g class="sfx-fall" style="--d:-${f(rnd() * t)}s;--t:${f(t)}s;--x:${f(dx)}px;--y:${f(y)}px"><g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"><path class="sfx-spin" d="${LEAF}" fill="${tint(cols[i % cols.length])}"/></g></g>`;
  }
  return `${svgOpen('season-fx', ' style="display:block;pointer-events:none"')}<style>${SEASON_FX_CSS}</style>${body}</svg>`;
}

/** a six-pointed paper star (two triangles), centre (x, y), r to the points */
function paperStar6(k, x, y, r, col, rot = 0) {
  const tri = (a0) => [0, 1, 2].map((i) => { const a = ((a0 + i * 120 - 90 + rot) * Math.PI) / 180; return P(x + Math.cos(a) * r, y + Math.sin(a) * r); }).join('L');
  const d = mix(col, '#1a2440', 0.3);
  // folded card: each point creased down its middle, one half catching the light, the other in shade
  const pt = (deg, rr) => { const a = ((deg - 90 + rot) * Math.PI) / 180; return P(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }, ri = r / Math.sqrt(3);
  let facets = '', outline = '';
  for (let i = 0; i < 6; i++) {
    const a = i * 60, tip = pt(a, r), c = P(x, y);
    facets += `<path d="M${c}L${pt(a - 30, ri)}L${tip}Z" fill="${nyC(k, mix(col, '#ffffff', 0.28))}"/><path d="M${c}L${tip}L${pt(a + 30, ri)}Z" fill="${nyC(k, mix(col, '#1a2440', 0.12))}"/>`;
    outline += `${i ? 'L' : 'M'}${pt(a - 30, ri)}L${tip}`;
  }
  k.raw(`<g><path d="M${tri(0)}ZM${tri(60)}Z" transform="translate(.8 1.3)" fill="#1f1820" opacity=".18"/>${facets}<path d="${outline}Z" fill="none" stroke="${nyC(k, d)}" stroke-width=".7" stroke-linejoin="round"/></g>`);
}
const HANUKKAH = {
  floor: () => {},
  frame: (dk, rid, lit, year, opts = {}) => {
    // a garland of blue and white folded paper stars on twine across the middle of the beam, the middle one biggest, the end
    // ones on longer strings so they hang clear of the porch lights
    const [ax, bx] = nyEnds(rid), y0 = NY_PIN_Y + 4, mx = (ax + bx) / 2, pts = swagPts([ax, y0], [bx, y0], 22, 28);
    twine(dk, pts, '#d8d2c8');
    for (let i = 0; i < 7; i++) { const t = (i + 0.5) / 7, [x, y] = atSwag(pts, t), big = i === 3, r = big ? 15 : 9, drop = big ? 5 : 3 + 14 * ((i - 3) / 3) ** 2; dk.line([[x, y], [x, y + drop]], nyC(dk, '#d8d2c8'), 0.6); paperStar6(dk, x, y + drop + r, r, i % 2 ? '#f6f4ee' : '#3a6ac8', (i * 7) % 11 - 5); }
    for (const x of [ax, bx]) pin(dk, x, y0); void mx;
    // a menorah on a little shelf on the post: eight candles in a row and the helper candle raised in the middle; one
    // more lit each night, from right to left, the helper always lit
    const night = Math.max(1, Math.min(8, opts.night || 8)), sx = POST_X - 30, sy = 132, lw = 46;
    dk.rect(sx - 2, sy, lw + 8, 3.4, nyC(dk, '#8a6440'), { jit: 0.1 });
    dk.line([[sx + 8, sy + 3.4], [POST_X + 1, sy + 14]], nyC(dk, '#6e4e32'), 1.6);
    const brass = nyC(dk, '#c8a040'), brassD = nyC(dk, '#8a6a20'), cx = sx + lw / 2 + 2;
    dk.raw(`<path d="M${P(cx - 5, sy)}L${P(cx + 5, sy)}L${P(cx + 2, sy - 3)}L${P(cx + 1, sy - 10)}L${P(cx - 1, sy - 10)}L${P(cx - 2, sy - 3)}Z" fill="${brass}" stroke="${brassD}" stroke-width=".4"/>`
      + `<path d="M${P(sx + 3, sy - 13)}L${P(sx + lw + 1, sy - 13)}" stroke="${brass}" stroke-width="1.6"/>`);
    const xs = [0, 1, 2, 3, 5, 6, 7, 8].map((i) => sx + 3 + (i * (lw - 2)) / 8);
    const cup = (x, y) => `<rect x="${f(x - 1.8)}" y="${f(y - 1.4)}" width="3.6" height="2" fill="${brass}" stroke="${brassD}" stroke-width=".3"/>`;
    const candle = (x, y, on) => `<rect x="${f(x - 0.9)}" y="${f(y - 7)}" width="1.8" height="6" fill="${nyC(dk, '#f2f0f8')}"/>` + (on ? `<g class="hol-flame" style="transform-origin:${f(x)}px ${f(y - 7)}px"><path d="M${P(x, y - 11.4)}Q${P(x + 1.5, y - 8.6)} ${P(x, y - 7)}Q${P(x - 1.5, y - 8.6)} ${P(x, y - 11.4)}Z" fill="#ffb02e"/></g>` : '');
    let s = '';
    if (lit) for (let i = 0; i < night; i++) dk.glow(xs[7 - i], sy - 22, 10, '#ffc060', 0.5);
    xs.forEach((x, i) => { s += cup(x, sy - 13) + candle(x, sy - 14.4, 7 - i < night); });
    s += cup(cx, sy - 19) + candle(cx, sy - 20.4, true);   // the helper candle, raised in the middle
    dk.raw(s + `<path d="M${P(cx, sy - 10)}L${P(cx, sy - 19)}" stroke="${brass}" stroke-width="1.4"/>`);
    return false;
  },
};

/** Where a holiday's tappable piece sits, as fractions of the scene ({x, y, r}), or null: Easter's centre egg. */
export function holidayTapSpot(regionId, holiday) {
  if (holiday !== 'easter' || !REGION[regionId]) return null;
  const [ax, bx] = nyEnds(regionId), y0 = NY_PIN_Y + 4, [x, y] = atSwag(swagPts([ax, y0], [bx, y0], 26, 30), 0.5);
  return { x: x / W, y: (y + 6 + 27 * 0.6) / H, r: 18 / W };
}
/**
 * holidayFxSVG(holiday, { timeOfDay }) -> an overlay like seasonFxSVG's for things a holiday sends drifting past
 * (Valentine's Day: a few heart-shaped petals), or '' when it has none. Same viewBox, classes and CSS (SEASON_FX_CSS).
 */
export function holidayFxSVG(holiday, { timeOfDay = 'day', view } = {}) {
  if (holiday === 'day_of_the_dead') return deadFxSVG(timeOfDay);
  if (holiday === 'bonfire_night') return bonfireFxSVG(timeOfDay, view);
  if (holiday === 'thanksgiving') return leavesFxSVG(timeOfDay);
  if (holiday !== 'valentines') return '';
  const tod = pickTime(timeOfDay), m = MOOD[tod], tint = (c) => mix(mix(c, m.c1, m.a1 * 0.7), m.c2, m.a2 * 0.7);
  const rnd = rngFrom('valentines|fx'), cols = ['#e0707e', '#c8323c', '#f3d9d2', '#e89aa2'];
  let body = '';
  for (let i = 0; i < 9; i++) {
    const x = rnd() * W, y = rnd() * (H - 40), t = 14 + rnd() * 8, dx = (rnd() - 0.3) * 80, s = 10 + rnd() * 4;
    body += `<g class="sfx-fall" style="--d:-${f(rnd() * t)}s;--t:${f(t)}s;--x:${f(dx)}px;--y:${f(y)}px"><g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"><path class="sfx-spin" d="${HEART}" fill="${tint(cols[i % cols.length])}" opacity=".9"/></g></g>`;
  }
  return `${svgOpen('season-fx', ' style="display:block;pointer-events:none"')}<style>${SEASON_FX_CSS}</style>${body}</svg>`;
}

// the Day of the Dead's drifting things: marigold petals and, by day, a few monarch butterflies fluttering slowly across
const MONARCH = 'M0 0C-.1 -.3 -.5 -.42 -.56 -.2C-.6 -.02 -.3 .04 -.1 .02C-.32 .1 -.4 .34 -.2 .38C-.06 .4 0 .2 0 .06C0 .2 .06 .4 .2 .38C.4 .34 .32 .1 .1 .02C.3 .04 .6 -.02 .56 -.2C.5 -.42 .1 -.3 0 0Z';
function deadFxSVG(timeOfDay) {
  const tod = pickTime(timeOfDay), m = MOOD[tod], tint = (c) => mix(mix(c, m.c1, m.a1 * 0.7), m.c2, m.a2 * 0.7);
  const rnd = rngFrom('day_of_the_dead|fx'), cols = ['#e8742a', '#f0902a', '#f6b03a'];
  let body = '';
  for (let i = 0; i < 10; i++) {
    const x = rnd() * W, y = rnd() * (H - 40), t = 13 + rnd() * 8, dx = (rnd() - 0.3) * 80, s = 5 + rnd() * 3;
    body += `<g class="sfx-fall" style="--d:-${f(rnd() * t)}s;--t:${f(t)}s;--x:${f(dx)}px;--y:${f(y)}px"><g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})"><ellipse class="sfx-spin" rx=".5" ry=".28" fill="${tint(cols[i % 3])}"/></g></g>`;
  }
  if (tod !== 'night') for (let i = 0; i < 3; i++) {
    const x = 40 + rnd() * 300, y = 120 + rnd() * 160, t = 24 + rnd() * 10;
    body += `<g class="hol-drift" style="--d:-${f(rnd() * t)}s;--t:${f(t)}s"><g transform="translate(${f(x)} ${f(y)}) scale(16)"><path class="hol-wing" d="${MONARCH}" fill="${tint('#e8842a')}" stroke="${tint('#2a2024')}" stroke-width=".06"/><path d="M0 -.04L0 .2" stroke="${tint('#2a2024')}" stroke-width=".07"/></g></g>`;
  }
  const css = '.season-fx .hol-drift{animation:hol-drift var(--t,26s) ease-in-out var(--d,0s) infinite alternate}'
    + '.season-fx .hol-wing{transform-box:fill-box;transform-origin:center;animation:hol-wing .45s ease-in-out infinite alternate}'
    + '@keyframes hol-drift{0%{transform:translate(-60px,10px)}50%{transform:translate(20px,-24px)}100%{transform:translate(90px,6px)}}'
    + '@keyframes hol-wing{from{transform:scaleX(1)}to{transform:scaleX(.35)}}'
    + '@media (prefers-reduced-motion:reduce){.season-fx .hol-drift,.season-fx .hol-wing{animation:none}}';
  return `${svgOpen('season-fx', ' style="display:block;pointer-events:none"')}<style>${SEASON_FX_CSS}${css}</style>${body}</svg>`;
}

export const HOLIDAY_ART = { christmas: CHRISTMAS, new_year: NEW_YEAR, valentines: VALENTINES, lunar_new_year: LUNAR_NEW_YEAR_ART, easter: EASTER, may_day: MAY_DAY, migratory_bird_day: MIGRATORY_BIRD_DAY, pride: PRIDE, fourth_of_july: FOURTH_OF_JULY, wattle_day: WATTLE_DAY, day_of_the_dead: DAY_OF_THE_DEAD, diwali: DIWALI_ART, halloween: HALLOWEEN, bonfire_night: BONFIRE_NIGHT, thanksgiving: THANKSGIVING, hanukkah: HANUKKAH };

function holidayFloor(k, hol) {
  const art = HOLIDAY_ART[hol];
  if (!art) return;
  decorLayer(k, 'floor', (dk) => art.floor(dk, k.rid));
}
function holidayFrame(k, hol, lit, year, night) {
  const art = HOLIDAY_ART[hol];
  if (!art) return false;
  let own = false;
  decorLayer(k, 'frame', (dk) => { own = art.frame(dk, k.rid, lit, year, { night }); });
  return own;
}

function porch(k, R, { rail = true, lights, lamps, items, hooks, holiday, year, night } = {}) {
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

  besideSeason(k, R.porch.rail);
  if (rail) { railing(k, R.porch.rail, paint, paintD, paintL); at(k, 'rail'); }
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
  // depth: the far boards sit a little in the porch's shade
  { const g = `${k.uid}d`; k.def(`<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f1820" stop-opacity=".16"/><stop offset="1" stop-color="#1f1820" stop-opacity="0"/></linearGradient>`); k.raw(`<rect x="-8" y="${FLOOR_Y + 5}" width="${W + 16}" height="60" fill="url(#${g})"/>`); }
  rug(k, R.porch.rug);
  // the porch swing's shadow on the boards, so it hangs over the porch rather than in the air
  for (const h of hard) if (h.swing) k.raw(`<ellipse cx="${f(h.x + 4)}" cy="${FLOOR_Y + 12}" rx="${f(h.w * 0.44)}" ry="7" fill="#1f1820" opacity=".22"/>`);
  // lamplight on the boards (dusk and night)
  if (k.lit) {
    if (lit) { const g = `${k.uid}w`; k.def(`<linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd98a" stop-opacity=".18"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></linearGradient>`); k.raw(`<rect x="-8" y="${FLOOR_Y + 5}" width="${W + 16}" height="80" fill="url(#${g})"/>`); }
    pools.forEach((l, i) => {
      const g = `${k.uid}l${i}`, x = l.x * W, y = l.y * H;
      k.def(`<radialGradient id="${g}"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".6"/><stop offset=".55" stop-color="#ffd27a" stop-opacity=".24"/><stop offset="1" stop-color="#ffc56e" stop-opacity="0"/></radialGradient>`);
      k.raw(`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f((l.r || 0.3) * W)}" ry="${f((l.r || 0.3) * W * 0.26)}" fill="url(#${g})"/>`);
    });
  }
  if (holiday) holidayFloor(k, holiday);
  // everything from here on (posts, roof beam, eave, lights, hardware) is the porch frame: porchLayersSVG
  // splits the drawing here so distant birds can pass behind the frame but in front of the railing
  k.raw(FRAME_MARK);
  // corner post (right) and the wall pilaster (left edge)
  const px = POST_X, pw = POST_W;
  k.poly([[-8, BEAM_Y - 4], [8, BEAM_Y - 4], [9, FLOOR_Y + 3], [-8, FLOOR_Y + 3]], paint, { jit: 0.5 });
  k.poly([[px, BEAM_Y - 4], [px + pw, BEAM_Y - 4], [px + pw + 1, FLOOR_Y + 3], [px - 1, FLOOR_Y + 3]], paint, { jit: 0.6, so: 0.22 });
  k.line([[px + 4, BEAM_Y + 12], [px + 4.6, FLOOR_Y - 18]], paintL, 2, { o: 0.6 });
  k.poly([[px - 4, FLOOR_Y - 15], [px + pw + 4, FLOOR_Y - 15], [px + pw + 5, FLOOR_Y + 4], [px - 5, FLOOR_Y + 4]], paintD, { jit: 0.5 });
  k.cut([[px, BEAM_Y, 1], [px - 30, BEAM_Y, 1], [px - 14, BEAM_Y + 8], [px - 4, BEAM_Y + 20], [px, BEAM_Y + 36, 1]], paintD, { jit: 0.4 });
  k.poly([[W + 8, BEAM_Y - 4], [W + 8, BEAM_Y + 30], [px + pw, BEAM_Y + 12], [px + pw, BEAM_Y - 4]], paintD, { jit: 0.4, sh: false });
  part(k, 'accent', () => accent(k, kind));
  // roof beam, then the eave over it
  k.poly([[-8, 18], [W + 8, 17], [W + 8, BEAM_Y - 0.6], [-8, BEAM_Y]], wood, { jit: 0.5, so: 0.24, sy: 3.2 });
  k.line([[-8, BEAM_Y - 3.4], [W + 8, BEAM_Y - 4]], woodD, 1, { o: 0.5 });
  k.poly([[px - 5, BEAM_Y - 4], [px + pw + 5, BEAM_Y - 4], [px + pw + 4, BEAM_Y + 6], [px - 4, BEAM_Y + 6]], paintD, { jit: 0.5 });
  fascia(k, kind, paint, paintD, wood);
  at(k, 'eave');
  // a holiday's own lights take the place of the warm porch lights
  if (holiday && HOLIDAY_ART[holiday]?.afterLights) { if (lit) stringLights(k); holidayFrame(k, holiday, lit, year, night); }   // a piece that hangs in front of the porch lights
  else if (!(holiday && holidayFrame(k, holiday, lit, year, night)) && lit) stringLights(k);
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

// ───────────────────────── seasons ─────────────────────────
// The view from the porch follows the real season (js/data/seasons.js decides which one it is). Each region-season
// is a small recipe, never a redrawn scene:
//   sky     [colour, amount]   the sky paper mixed toward a seasonal colour (full by day, less at dawn/dusk/night)
//   stain   [colour, amount]   the light: every cut colour nudged a little (cooler in winter, warmer in autumn)
//   map     { colour: colour } exact recolours of scene papers (far woods going bare, hedges russet, ploughed fields)
//   rules   [{ h:[from,to], s, to, t }]  every other paper whose hue falls in range mixed toward `to` by t (greens to snow,
//           to spring green, to autumn olive); the porch only grades what grows beside it
//   hide    [part names]       base-scene parts left out (an apple tree in leaf, sunflowers, summer fireflies, ...)
//   hideAt  { tod: [names] }   parts left out only at one time of day (the washing taken in on a winter night)
//   at      { hook: fn(k, hz) } seasonal layers drawn at named points of the scene (snow on the barn roof, redbud in the
//           tree line, wildflowers, puddles); they use their own random stream, so the base scene never shifts
// No season is the scene as it always was; a region-season with no recipe (an English summer) draws that too.
export const SEASONS = ['winter', 'spring', 'summer', 'fall', 'dry', 'green'];
const TEMPERATE = ['winter', 'spring', 'summer', 'fall'];
/** The season ids a region uses (outback_station has the temperate four on southern timing; the rainforest dry/green). */
export function seasonsFor(regionId) { return pickRegion(regionId) === 'rainforest_lodge' ? ['dry', 'green'] : [...TEMPERATE]; }
const pickSeason = (rid, s) => (s && seasonsFor(rid).includes(s) ? s : null);

function hsl(hex) {
  const [r, g, b] = hex2rgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, s, l];
}
function makeGrade({ map = {}, rules = [] }) {
  const cache = new Map();
  return (c) => {
    let r = cache.get(c);
    if (r) return r;
    r = map[c.toLowerCase()];
    if (!r) {
      r = c;
      const [h, sat] = hsl(c);
      for (const ru of rules) if (h >= ru.h[0] && h <= ru.h[1] && sat >= (ru.s ?? 0.12)) { r = mix(c, ru.to, ru.t); break; }
    }
    cache.set(c, r);
    return r;
  };
}
const seasonArt = (k) => (k.season ? k.ss : null);
/** a named part of a scene: left out in seasons that hide it, followed by that season's layer of the same name */
function part(k, name, fn) {
  const sa = seasonArt(k);
  if (sa?.hide?.includes(name) || sa?.hideAt?.[k.tod]?.includes(name)) k.ghost(fn); else fn();
  at(k, name);
}
/** a seasonal layer at a named point of the scene (nothing without a season) */
function at(k, name) {
  const fn = seasonArt(k)?.at?.[name];
  if (fn) k.seasonal(() => fn(k, k.hz));
}
function besideSeason(k, kind) {
  const was = k.grading(!!k.ss && k.ss.besideGrade !== false);
  part(k, 'beside', () => beside(k, kind));
  k.grading(was);
}

// ── seasonal pieces
const snowCol = (k) => (k.tod === 'night' ? '#dfe8ff' : '#f5f7fb');
const along = (x0, x1, step, yFn) => { const p = []; for (let x = x0; x <= x1 + 0.01; x += step) p.push([x, yFn(x)]); return p; };
/** snow lying along the top of something: pts follow its upper edge, th is how deep it lies */
function snowOn(k, pts, th = 4, opt = {}) {
  const top = [], bot = [], n = pts.length;
  pts.forEach(([x, y], i) => {
    const e = i === 0 || i === n - 1 ? 0.2 : 1;
    top.push([x, y - th * e * (0.6 + k.rnd() * 0.6)]);
    bot.unshift([x + k.J(0.5), y + (opt.under ?? 1.3) * e]);
  });
  k.cut([...top, ...bot], snowCol(k), { jit: 0.3, so: opt.so ?? 0.1, sx: 0.6, sy: 1.2, o: opt.o });
}
/** snow on whatever part of a ridge rises above `level`, with a ragged snowline */
function capPeaks(k, yFn, x0, x1, level, opt = {}) {
  let seg = [];
  const flush = () => {
    if (seg.length > 2) {
      const bot = seg.map(([x], i) => [x, level + (i % 2 ? 2.2 : -0.6) + k.J(1.2)]).reverse();
      k.cut([...seg.map(([x, y]) => [x, y - 0.4]), ...bot], opt.col || snowCol(k), { smooth: false, jit: 0.3, sh: false, o: opt.o });
    }
    seg = [];
  };
  for (let x = x0; x <= x1; x += 4) { const y = yFn(x); if (y < level - 1) seg.push([x, y]); else flush(); }
  flush();
}
/** a leafless tree: forked branches, snow along the flatter ones */
function bareTree(k, x, base, h, w, col = '#6e5444', snow = false) {
  const segs = [];
  const grow = (x0, y0, ang, len, wd, d) => {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    segs.push([[x0, y0], [x1, y1], wd]);
    if (d > 0) { grow(x1, y1, ang - 0.36 - k.rnd() * 0.28, len * 0.74, wd * 0.62, d - 1); grow(x1, y1, ang + 0.32 + k.rnd() * 0.28, len * 0.7, wd * 0.62, d - 1); }
  };
  grow(x, base, -Math.PI / 2 + k.J(0.05), h * 0.4, w, 4);
  for (const [a, b, wd] of segs) k.line([a, b], col, Math.max(0.7, wd), { sh: wd > 2 });
  if (snow) for (const [a, b, wd] of segs) if (wd > 0.9 && Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) * 0.5) k.line([[a[0], a[1] - wd * 0.55], [b[0], b[1] - wd * 0.55]], snowCol(k), Math.max(1.1, wd * 0.7));
}
/** a little conifer with snow lying on each tier */
function snowFir(k, x, base, h, w, col = '#3f5e4e') {
  fir(k, x, base, h, w, col, 5);
  for (let i = 0; i < 5; i++) {
    const t1 = (i + 1) / 5, y1 = base - h + h * t1 * 0.94, wo = w * (0.22 + 0.78 * t1), wi = w * (0.1 + 0.5 * t1);
    snowOn(k, [[x - wo + 1, y1 - 0.6], [x - wi * 0.6, y1 - h * 0.05], [x + wi * 0.6, y1 - h * 0.05], [x + wo - 1, y1 - 0.6]], 1.8, { so: 0.06, under: 0.6 });
  }
  k.blob(x, base - h + 1.4, 1.8, 2.4, snowCol(k), { sh: false, n: 6 });
}
/** a breaking whitecap: a darker wave face, a thin white lip curling over at its left end, spray off the crest, foam behind */
function breaker(k, x, y, w, h, foam) {
  k.cut([[x - 2, y + 1.6, 1], [x + w * 0.22, y - h * 0.55], [x + w * 0.55, y - h * 0.8], [x + w * 0.85, y - h * 0.4], [x + w + 2, y + 1.6, 1], [x + w * 0.5, y + h * 0.45]], '#3c524e', { sh: false, o: 0.55, jit: 0.4 });
  const lip = [[x + w * 0.96, y + 0.4], [x + w * 0.72, y - h * 0.55], [x + w * 0.42, y - h * 0.95], [x + w * 0.2, y - h * 0.82], [x + w * 0.1, y - h * 0.3], [x + w * 0.15, y + h * 0.1], [x + w * 0.21, y - h * 0.12]];
  k.line(lip, foam, 1 + h * 0.16, { smooth: true, o: 0.95 });
  k.line([[x + w * 0.62, y - h * 0.4], [x + w * 0.4, y - h * 0.62], [x + w * 0.24, y - h * 0.5]], foam, 0.7, { smooth: true, o: 0.6 });
  // tumbling whitewater where the lip is breaking: a ragged run of small foam bits, never one slab
  for (let i = 0; i < 4 + Math.round(h); i++) { const t = 0.16 + (i / (4 + h)) * 0.4; k.blob(x + w * t + k.J(1.5), y - h * (0.85 - t * 0.5) + k.J(0.8), 0.7 + k.rnd() * 0.5 + h * 0.08, 0.5 + k.rnd() * 0.4 + h * 0.05, foam, { n: 6, sh: false, o: 0.7 + k.rnd() * 0.25 }); }
  // spray blown back off the crest
  for (let i = 0; i < 6 + Math.round(h); i++) { const t = 0.12 + k.rnd() * 0.5; k.dot(x + w * t + k.J(2), y - h * (0.9 + k.rnd() * 0.7) - 1, 0.4 + k.rnd() * 0.6, foam, { o: 0.55 + k.rnd() * 0.4 }); }
  // broken foam spilling down the face and trailing behind the crest
  for (let i = 0; i < 5 + Math.round(h * 1.5); i++) { const t = 0.1 + k.rnd() * 0.75; k.dot(x + w * t, y - h * 0.1 + k.rnd() * h * 0.45, 0.4 + k.rnd() * 0.8, foam, { o: 0.5 + k.rnd() * 0.4 }); }
  k.line([[x + w * 0.22, y + h * 0.3 + 1], [x + w * 0.88, y + h * 0.25 + 1]], foam, 0.8, { o: 0.5, dash: '4 3 1 3' });
}
/** a fallen leaf on the ground */
const litter = (k, x, y, col, s = 1) => leafCut(k, x, y, 5.4 * s, k.rnd() * 360, col, null, 0.42, { sh: false });
/** a round crown of blossom or autumn colour, cut in two tones with a scatter of lighter dots */
function crown(k, x, y, r, col, light, dots = 6) {
  k.blob(x, y, r, r * 0.8, col, { lump: 0.16, n: 10, so: 0.14 });
  for (let i = 0; i < dots; i++) { const a = k.rnd() * 6.28, d = k.rnd() * r * 0.7; k.dot(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.75, 1.2 + k.rnd() * 1.2, light); }
}
const flowerSpike = (k, x, base, h, col, n = 5) => {
  k.line([[x, base], [x + 0.6, base - h]], '#5f7a4a', 1.1);
  for (let i = 0; i < n; i++) k.blob(x + (i % 2 ? 1 : -1) * 0.8, base - h * 0.35 - i * (h * 0.65 / n), 2.2 - i * 0.22, 1.9 - i * 0.18, col, { n: 6, sh: false });
};
const daisy = (k, x, y, r, col, centre) => { k.dot(x, y, r, col); k.dot(x, y, r * 0.38, centre); };
/** the station's earth dam below the tank: level 1 brim-full, lower shows the cracked clay bed */
function dam(k, hz, level) {
  const x = 176, y = hz + 40;
  k.blob(x, y - 2.4, 31, 6.4, '#b8683e', { lump: 0.06, n: 12, so: 0.14 });
  k.blob(x, y, 26, 4, '#d8b48c', { lump: 0.06, n: 12, sh: false });
  for (const [a, b] of [[[158, y - 1], [166, y + 1.4]], [[170, y - 2], [174, y + 2]], [[184, y + 1.6], [192, y - 1]], [[194, y + 1], [198, y - 1.6]]]) k.line([a, b], '#b08a64', 0.6, { o: 0.8 });
  if (level > 0.4) k.blob(x, y + 0.2, 25 * level, 3.6 * level, '#86a8b4', { lump: 0.05, n: 12, sh: false });
  else k.blob(x + 3, y + 0.8, 25 * level, 3.6 * level + 0.6, '#9a9478', { lump: 0.05, n: 10, sh: false });
  if (level > 0.4) k.line([[x - 14 * level, y - 0.8], [x + 4 * level, y - 1.2]], '#eaf2f4', 0.8, { o: 0.8 });
}
/** a cluster of blackberries: glossy purple-black drupes, one still red */
function blackberries(k, x, y, s = 1) {
  for (const [dx, dy, c] of [[-1.6, 0, '#2a1830'], [1.6, -0.4, '#3a2240'], [0, -1.8, '#2a1830'], [0.4, 1.6, '#3a2240'], [3, 1.4, '#b03040']]) k.blob(x + dx * s, y + dy * s, 1.3 * s, 1.4 * s, c, { n: 6, sh: false });
  k.dot(x - 1.9 * s, y - 0.4 * s, 0.36 * s, '#8a7a9a');
}
/** the climbing rose on the English post: in bloom (summer), in bud, or bare with hips */
function roseAccent(k, leaf, mode) {
  const px = POST_X;
  k.line([[px + 14, FLOOR_Y - 10], [px + 2, FLOOR_Y - 46], [px + 15, FLOOR_Y - 92], [px + 4, FLOOR_Y - 140]], mode === 'hips' ? '#6a5a3a' : '#4f7a4a', 2, { smooth: true, sh: true });
  const leaves = mode === 'hips' ? [[4, FLOOR_Y - 40, 200]] : [[4, FLOOR_Y - 40, 200], [15, FLOOR_Y - 80, -20], [5, FLOOR_Y - 120, 190]];
  for (const [x, y, a] of leaves) { const r = a * Math.PI / 180; k.cut([[px + x, y, 1], [px + x + Math.cos(r - 0.5) * 6, y + Math.sin(r - 0.5) * 6], [px + x + Math.cos(r) * 12, y + Math.sin(r) * 12, 1], [px + x + Math.cos(r + 0.5) * 6, y + Math.sin(r + 0.5) * 6]], leaf, { sh: false, jit: 0.4 }); }
  for (const [x, y] of [[3, FLOOR_Y - 58], [16, FLOOR_Y - 100], [5, FLOOR_Y - 136]]) {
    if (mode === 'hips') { k.blob(px + x - 2, y, 2.2, 2.8, '#c8402a', { n: 6, so: 0.2 }); k.blob(px + x + 2.4, y + 2, 2, 2.6, '#b5341f', { n: 6, so: 0.2 }); }
    else if (mode === 'buds') { k.blob(px + x, y, 2, 3, '#7fae5a', { n: 6, sh: false }); k.blob(px + x, y - 1.6, 1.4, 1.8, '#e58fa6', { n: 6, sh: false }); }
    else { k.blob(px + x, y, 4.4, 4.4, '#e58fa6', { n: 7, so: 0.2 }); k.blob(px + x, y, 2, 2, '#f6c9d2', { n: 6, sh: false }); }
  }
}
// what grows beside the eastern porch through the year: hydrangea shrubs, leafing, in flower, fading, dried
function hydrangeaYear(k, leaf, heads, { scale = 0.8, snow = false, bare = false } = {}) {
  [[-4, 330, 22], [26, 318, 18], [52, 334, 16], [320, 326, 18], [342, 314, 16], [372, 330, 20]].forEach(([x, y, r], i) => {
    if (bare) for (const dx of [-0.7, -0.2, 0.3, 0.8]) k.line([[x + dx * r * 0.5, y + 34], [x + dx * r, y + 2]], '#7a6450', 1.4);
    else k.blob(x, y + 18, r * 1.1, r * 0.9, leaf, { lump: 0.15 });
    if (heads) hydrangea(k, x, y + (bare ? 2 : 0), r * scale, heads[i % heads.length]);
    if (snow) k.blob(x, y - r * scale * 0.5 + (bare ? 2 : 0), r * scale * 0.85, r * scale * 0.34, snowCol(k), { sh: false, n: 8, lump: 0.1 });
  });
}
// the English cottage-garden border: hollyhocks and foxgloves, through the year
function borderYear(k, mode) {
  const b = FLOOR_Y - 4;
  const dead = (x, h, lean) => {
    k.line([[x, b], [x + lean * 0.5, b - h * 0.5], [x + lean, b - h]], '#8a7656', 1.8, { smooth: true });
    for (let i = 0; i < 5; i++) { const t = 0.5 + i * 0.12; k.blob(x + lean * t + (i % 2 ? 2 : -2), b - h * t, 2.2, 2.8, i < 2 && mode === 'fall' ? '#8a6a3a' : '#a48a62', { n: 6, sh: false }); }
    if (mode === 'winter') k.blob(x + lean, b - h - 1, 2.2, 1.2, snowCol(k), { sh: false, n: 6 });
  };
  if (mode === 'spring') {
    stalkFlower(k, 44, b, 84, '#c9a0d0', '#fbf6ea', -3); stalkFlower(k, 372, b, 96, '#f3c3c6', '#c8553d', 2);
    for (const [x, y] of [[14, b - 6], [26, b - 2], [330, b - 4], [346, b - 8]]) { for (let i = 0; i < 4; i++) leafCut(k, x, y + 2, 9, -150 + i * 40, '#6fa85a', null, 0.4, { sh: false }); daisy(k, x - 2, y - 3, 2.6, '#f6e68a', '#e8b83a'); daisy(k, x + 3, y - 1, 2.2, '#f6e68a', '#e8b83a'); }
  } else {
    dead(18, 116, 4); dead(44, 92, -3); dead(330, 100, -4); dead(372, 124, 2);
    if (mode === 'fall') {
      stalkFlower(k, 372, b, 60, '#f3c3c6', '#c8553d', 2);
      for (const [x, y] of [[22, b - 8], [340, b - 6], [358, b - 14]]) { k.blob(x, y + 4, 10, 6, '#6f8a52', { lump: 0.2, n: 9 }); for (let i = 0; i < 6; i++) daisy(k, x - 7 + i * 2.8, y - (i % 2) * 3, 2, '#9a7ac8', '#f2c14e'); }
    }
  }
}

const SEASON_ART = {
  eastern_backyard: {
    winter: {
      sky: ['#dfe3e8', 0.62], stain: ['#c9d3e0', 0.08],
      map: { '#9cbf9a': '#ab9fa2', '#84ad80': '#978a88' },
      rules: [{ h: [60, 170], to: '#e4ebf4', t: 0.86 }],
      hide: ['apple', 'apples', 'beans', 'sunflowers', 'fireflies', 'beside'],
      hideAt: { night: ['laundry'] },
      at: {
        // bare woods: trunks showing through, a few snowy white pines and hemlocks standing out dark
        treeline(k, hz) {
          for (let i = 0; i < 26; i++) { const x = k.rnd() * W, y = hz - 12 + k.J(3); k.line([[x, y], [x + k.J(1), hz + 3]], '#7d6c6a', 0.8, { o: 0.55 }); }
          for (const [x, h, w] of [[22, 46, 13], [118, 36, 10], [212, 28, 8], [374, 44, 12]]) snowFir(k, x, hz + 3, h, w);
        },
        barn(k, hz) {
          const bx = 92, by = hz + 26;
          k.cut([[bx - 2, by - 38.6, 1], [bx + 12.4, by - 57.6, 1], [bx + 53.6, by - 57.6, 1], [bx + 68, by - 38.6, 1], [bx + 58, by - 41.4], [bx + 46, by - 40], [bx + 34, by - 42], [bx + 22, by - 40.2], [bx + 9, by - 41.6]], snowCol(k), { jit: 0.4, so: 0.1, sy: 1.4 });
          k.blob(bx - 4, by - 60, 8.6, 4.2, snowCol(k), { n: 8, so: 0.08 });
        },
        apple(k, hz) { bareTree(k, 34, hz + 104, 98, 7, '#6e5444', true); },
        sunflowers(k, hz) { for (const [x, h] of [[372, 58], [384, 50]]) { k.line([[x, hz + 92], [x - 1, hz + 92 - h]], '#8a7656', 1.6); k.blob(x + 2.4, hz + 96 - h, 4, 4.4, '#6b4a33', { n: 8, sh: false }); k.blob(x + 2, hz + 92 - h, 3.4, 1.6, snowCol(k), { n: 6, sh: false }); } },
        fence(k, hz) {
          snowOn(k, along(-4, W + 4, 13, () => hz + 122), 3);
          for (let x = 4; x < W + 10; x += 15) k.poly([[x + 0.6, hz + 117.4], [x + 4.5, hz + 110.6], [x + 8.4, hz + 117.4], [x + 4.5, hz + 115.6]], snowCol(k), { jit: 0.2, sh: false });
        },
        // the foundation evergreens (boxwood, rhododendron) with snow lying on top
        beside(k) {
          for (const [x, y, r] of [[-4, 338, 24], [28, 330, 19], [56, 342, 14], [322, 336, 17], [346, 326, 16], [376, 338, 22]]) {
            k.blob(x, y + 10, r * 1.1, r * 0.8, '#46664c', { lump: 0.16 });
            k.blob(x + r * 0.25, y + 14, r * 0.55, r * 0.36, '#58785a', { lump: 0.2, sh: false });
            snowOn(k, along(x - r * 0.95, x + r * 0.95, r * 0.38, (xx) => y + 10 - r * 0.8 * Math.sqrt(Math.max(0, 1 - ((xx - x) / (r * 1.1)) ** 2)) + 1.5), r * 0.22, { under: r * 0.1 });
          }
        },
        // the raised beds under a blanket of snow, a few dead stalks poking through
        beds(k, hz) {
          for (const [x, y, w] of [[176, hz + 78, 92], [282, hz + 72, 88], [210, hz + 106, 120]]) {
            snowOn(k, along(x - 3, x + w + 3, 8, (xx) => y + 5 - (xx - x) / w * 2), 7, { under: 2.4 });
            for (let i = 0; i < 4; i++) { const sx = x + 12 + k.rnd() * (w - 24); k.line([[sx, y + 2], [sx + k.J(2), y - 5 - k.rnd() * 4]], '#8a7656', 0.9); }
          }
        },
        rail(k) { snowOn(k, along(-8, W + 8, 10, (x) => RAIL_Y - 0.4 - (x + 8) / (W + 16)), 4.6); },
        eave(k) {
          snowOn(k, along(-8, W + 8, 12, () => 2), 9, { under: 1.6 });
          for (const [x, l] of [[24, 12], [61, 8], [98, 15], [153, 9], [208, 13], [264, 7], [301, 12], [338, 10]]) {
            k.cut([[x - 2.2, 17, 1], [x + 2.2, 17, 1], [x + 0.4, 17 + l, 1]], '#dceaf4', { smooth: false, jit: 0.2, so: 0.12 });
            k.line([[x - 0.8, 18], [x - 0.1, 15 + l * 0.8]], '#ffffff', 0.6, { o: 0.7 });
          }
        },
      },
    },
    summer: {
      hide: ['apples'],
      at: {
        // midsummer: the apples are still small and green among the leaves (they redden in the fall)
        apples(k, hz) { for (const [x, y] of [[14, hz + 30], [44, hz + 22], [58, hz + 40], [26, hz + 46], [36, hz + 8], [6, hz + 14], [52, hz + 6]]) k.blob(x, y, 2.6, 2.6, '#a8c860', { sh: false, n: 6 }); },
      },
    },
    spring: {
      sky: ['#bfe0f2', 0.15],
      map: { '#9cbf9a': '#b8d69c', '#84ad80': '#a2ca8a' },
      rules: [{ h: [60, 170], to: '#c3e38f', t: 0.3 }],
      hide: ['apples', 'sunflowers', 'fireflies', 'beside'],
      at: {
        // redbud (rosy magenta) and flowering dogwood (white) lighting up the edge of the woods
        treeline(k, hz) {
          for (const [x, r, red] of [[16, 10, 1], [64, 10, 0], [146, 11, 1], [230, 10, 0], [364, 10, 1], [388, 8, 0]]) {
            k.line([[x, hz + 4], [x + 0.6, hz - 6]], '#6e5444', 1.6);
            if (red) crown(k, x, hz - 10, r, '#c8619c', '#e48fbe', 7);
            else { k.blob(x, hz - 10, r, r * 0.72, '#9cc48a', { lump: 0.18, n: 10, so: 0.14 }); for (let i = 0; i < 12; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()) * r * 0.85; k.dot(x + Math.cos(a) * d, hz - 10 + Math.sin(a) * d * 0.7, 1.4 + k.rnd() * 0.6, '#fdfaf2'); } }
          }
        },
        apple(k, hz) { for (let i = 0; i < 30; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()); k.dot(34 + Math.cos(a) * d * 40, hz + 34 + Math.sin(a) * d * 26, 1.4 + k.rnd() * 1.2, i % 3 ? '#fbf3f3' : '#f4c6d4'); } },
        beside(k) { hydrangeaYear(k, '#6fa85a', ['#cfe0a0', '#d8e6b0'], { scale: 0.42 }); },
      },
    },
    fall: {
      sky: ['#cfe0ea', 0.15], stain: ['#e8b070', 0.04],
      map: { '#9cbf9a': '#c7a46e', '#84ad80': '#b5804e', '#5f8f55': '#a49a44', '#76a565': '#c49a3e', '#6b9c5c': '#b48838', '#86b273': '#d6ae4c', '#a2c77f': '#b8bd7a' },
      rules: [{ h: [60, 170], to: '#b4b06a', t: 0.28 }],
      hide: ['sunflowers', 'fireflies', 'beside'],
      at: {
        // sugar maples, red maples, oaks and hickories: red, orange and gold along the woods
        treeline(k, hz) {
          const cols = [['#c8553d', '#e07a5a'], ['#e0823a', '#f0a860'], ['#e8b84a', '#f4d27a'], ['#b8452f', '#d86a4a'], ['#d9a040', '#ecc066']];
          for (let i = 0; i < 17; i++) { const x = i * 24 + k.J(6), q = x > 252 && x < 344; const [c, l] = cols[(i * 3) % 5]; crown(k, x, hz - 9 + k.J(2), q ? 7 : 8 + k.rnd() * 4, q ? mix(c, '#b8a080', 0.35) : c, l, q ? 2 : 5); }
        },
        apples(k, hz) { for (const [x, y] of [[48, hz + 100], [20, hz + 104]]) k.blob(x, y, 3, 2.6, '#b8402f', { n: 6, sh: false }); },
        beds(k, hz) {
          for (const [x, y, r] of [[226, hz + 103, 6], [252, hz + 104, 7.6], [298, hz + 102, 6.4]]) {
            k.blob(x, y, r, r * 0.78, '#e0782e', { n: 11, lump: 0.05, so: 0.2 });
            k.line([[x, y - r * 0.7], [x, y + r * 0.7]], '#b85a1e', 0.8, { o: 0.7 }); k.line([[x - r * 0.45, y - r * 0.6], [x - r * 0.5, y + r * 0.6]], '#b85a1e', 0.7, { o: 0.6 });
            k.line([[x, y - r * 0.7], [x + 1.4, y - r - 1.6]], '#6b5a33', 1.6);
          }
          const leafCols = ['#c8553d', '#e0823a', '#e8b84a', '#b8452f'];
          for (let i = 0; i < 18; i++) litter(k, 4 + k.rnd() * 382, hz + 88 + k.rnd() * 22, leafCols[i % 4], 0.9);
        },
        sunflowers(k, hz) { for (const [x, h] of [[372, 62], [384, 54]]) { k.line([[x, hz + 92], [x - 1, hz + 92 - h]], '#8a7a4a', 1.8); k.blob(x + 3, hz + 97 - h, 6, 6.4, '#6b4a33', { n: 9 }); for (let i = 0; i < 5; i++) k.dot(x + 3 + Math.cos(i * 1.2) * 6, hz + 99 - h + Math.sin(i * 1.2) * 6, 1.6, '#c9a03a'); } },
        beside(k) { hydrangeaYear(k, '#8a8a4a', ['#b98a9a', '#a9b08a', '#c4949a', '#9a7a8a']); },
      },
    },
  },
  pacific_coast: {
    winter: {
      // winter storms: a grey sky over a dark grey-green sea, whitecaps breaking and spray bursting on the rocks
      sky: ['#aab2b5', 0.72], stain: ['#9aa6ac', 0.12],
      map: { '#9a9a5a': '#8c8c66', '#cdbf9f': '#b2ab9c', '#e3d6b4': '#cfc8b4', '#d8c9a4': '#c6bea8', '#6f9fa8': '#4f6a66', '#b4c6c6': '#a9b4b6', '#9ab3b1': '#93a4a4', '#7c9f86': '#6e9a74', '#a6a46a': '#8f8c6a' },
      hide: ['seapink', 'swell'],
      at: {
        back(k, hz) {
          k.torn((x) => 70 + Math.sin(x / 90) * 8, '#d4dadb', { o: 0.32, rim: false, jag: 2, bottom: hz - 40 });
          k.torn((x) => hz - 78 + Math.sin(x / 50) * 6 + Math.sin(x / 17) * 2, '#7f8a8f', { o: 0.38, rim: false, jag: 2.4, bottom: hz - 30 });
        },
        // a dusting on the highest far hill only; the coast itself stays green and wet
        farRidge(k, hz) { capPeaks(k, (x) => hz - 46 + Math.sin(x / 60) * 10 + Math.sin(x / 23 + 1) * 3, -8, W + 8, hz - 50); },
        point(k, hz) { bareTree(k, 224, hz + 13, 34, 2.4, '#5e5a4c'); },
        // whitecaps, not floes: each breaker is a dark steepening face with a thin white lip curling over at its
        // leading end, broken spray thrown off the crest and a scatter of foam spilling down behind it
        surf(k, hz) {
          const foam = '#f3f5f2';
          for (const [x, y, w, h] of [[-12, hz + 12, 70, 4], [92, hz + 18, 40, 3.4], [236, hz + 8, 58, 3.6], [300, hz + 20, 70, 4.6], [-6, hz + 32, 96, 6.4], [120, hz + 36, 94, 6], [228, hz + 30, 80, 6.4], [330, hz + 36, 70, 6]]) breaker(k, x, y, w, h, foam);
          // spray bursting on the sea stacks and the point: broken drops, not clouds
          for (const [x, y, s] of [[60, hz + 12, 1], [98, hz + 12, 0.7], [126, hz + 20, 0.9], [226, hz + 20, 0.9]]) {
            for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + k.J(1.1), d = (2 + k.rnd() * 11) * s; k.dot(x + Math.cos(a) * d * 1.2, y - 2 * s + Math.sin(a) * d, (0.5 + k.rnd() * 0.9) * s, foam, { o: 0.6 + k.rnd() * 0.35 }); }
          }
          // the last of the waves running up the sand: a lacy, broken line of foam, never a solid band
          k.line(along(-8, W + 8, 10, (x) => hz + 40 + Math.sin(x / 24) * 1.6), foam, 1.2, { smooth: true, o: 0.8, dash: '7 3 2 4' });
          k.line(along(-8, W + 8, 12, (x) => hz + 37.6 + Math.sin(x / 30 + 1) * 1.4), foam, 0.7, { smooth: true, o: 0.55, dash: '3 5 9 4' });
          for (let i = 0; i < 30; i++) { const x = k.rnd() * W; k.dot(x, hz + 38.5 + Math.sin(x / 24) * 1.6 + k.J(1.6), 0.5 + k.rnd() * 0.7, foam, { o: 0.7 }); }
        },
        mist(k, hz) { k.torn((x) => hz - 30 + Math.sin(x / 70 + 2) * 6, '#eef1ee', { o: 0.38, rim: false, jag: 2, bottom: hz + 4 }); k.torn((x) => hz + 30 + Math.sin(x / 60) * 4, '#eef1ee', { o: 0.22, rim: false, jag: 2, bottom: hz + 60 }); },
      },
    },
    spring: {
      sky: ['#b0d6ea', 0.24],
      map: { '#9a9a5a': '#7fae54', '#7c9f86': '#7fbc66', '#a6a46a': '#8cbc5c', '#6f8f5b': '#7fbe5e', '#56705f': '#5f9256' },
      rules: [{ h: [80, 170], to: '#8ed468', t: 0.18 }],
      at: {
        // a bigleaf maple on the point in new leaf, hung with yellow-green flower tassels; poppies and lupine on the slope
        point(k, hz) {
          roundTree(k, 224, hz + 13, 36, 14, '#5e5a4c', ['#9cc46a', '#b2d47a', '#a6cc70']); for (let i = 0; i < 9; i++) { const x = 212 + k.rnd() * 24, y = hz - 10 + k.rnd() * 14; k.line([[x, y], [x + 0.4, y + 4]], '#d8dc78', 1.8); }
          for (let i = 0; i < 16; i++) { const x = 136 + k.rnd() * 70, y = hz + 1 + k.rnd() * 6 + Math.abs(x - 170) * 0.08; k.dot(x, y, 1.5 + k.rnd() * 0.5, i % 3 ? '#f08a1e' : '#f6a83a'); }
          for (const x of [140, 152, 196, 204]) flowerSpike(k, x, hz + 6, 7, '#6c5cd0', 3);
        },
        // California poppies and lupine sheeting the headland
        headland(k, hz) {
          for (let i = 0; i < 34; i++) { const x = 262 + k.rnd() * 60, y = hz + 14 + k.rnd() * 20 - (x - 262) * 0.14; k.dot(x, y, 1.6 + k.rnd() * 0.6, i % 4 ? '#f08a1e' : '#f8b440'); }
          for (let i = 0; i < 10; i++) { const x = 266 + k.rnd() * 56, y = hz + 30 + k.rnd() * 8 - (x - 262) * 0.14; flowerSpike(k, x, y, 8 + k.rnd() * 3, i % 2 ? '#6c5cd0' : '#8a76e0', 3); }
        },
        // seashore lupine, thrift, beach primrose and poppies on the dunes
        dunes(k, hz) {
          for (const [x, y, h] of [[40, hz + 100, 18], [196, hz + 92, 15], [322, hz + 100, 17], [116, hz + 88, 13], [70, hz + 104, 15], [350, hz + 94, 14]]) { for (const a of [-140, -40]) leafCut(k, x, y - 2, 6, a, '#6f9a68', null, 0.4, { sh: false }); flowerSpike(k, x, y, h, '#6c5cd0'); flowerSpike(k, x + 5, y + 1, h * 0.7, '#8a76e0', 4); }
          for (const [x, y] of [[150, hz + 102], [276, hz + 94], [108, hz + 104], [62, hz + 106], [360, hz + 100], [236, hz + 100]]) { k.blob(x, y, 4.6, 2.4, '#6f9a68', { n: 7, sh: false }); for (let i = 0; i < 4; i++) k.dot(x - 3 + i * 2, y - 2.6 - (i % 2) * 1.4, 1.7, i % 2 ? '#f3c3c6' : '#e58fa6'); }
          for (const [cx, cy, n] of [[176, hz + 104, 5], [300, hz + 98, 5], [86, hz + 96, 4], [20, hz + 104, 4], [252, hz + 104, 4]]) for (let i = 0; i < n; i++) daisy(k, cx + k.J(9), cy + k.J(3), 2.2 + k.rnd() * 0.6, i % 3 ? '#f08a1e' : '#f6a83a', '#d0601a');
        },
        // red-flowering currant, the Northwest's first pink of spring, among the salal
        beside(k) { for (const [x, y] of [[30, 356], [50, 340], [344, 352], [366, 336]]) for (let i = 0; i < 5; i++) k.blob(x + (i % 2) * 3, y + i * 3.6, 2.6 - i * 0.2, 2.2, i % 2 ? '#d8607e' : '#e9829a', { n: 6, so: 0.14 }); },
      },
    },
    summer: {
      // the dry summer: the grass on the point, the headland and the dunes cured gold, blue sky over a calm sea
      sky: ['#a4cce2', 0.24], stain: ['#f0d090', 0.035],
      map: { '#9a9a5a': '#c9a656', '#7c9f86': '#cfae66', '#a6a46a': '#c8a95e', '#6f8f5b': '#bca05c', '#56705f': '#a48f56', '#6f9fa8': '#5f9eb0' },
      at: {
        headland(k, hz) {
          // coyote brush and a few dark shrubs staying green in the gold
          for (const [x, y, r] of [[268, hz + 30, 7], [290, hz + 22, 6], [312, hz + 14, 5], [252, hz + 34, 5]]) k.blob(x, y, r, r * 0.6, '#5f7448', { lump: 0.2, n: 8, so: 0.12 });
          for (let i = 0; i < 12; i++) { const x = 262 + k.rnd() * 70, y = hz + 22 + k.rnd() * 14 - (x - 262) * 0.18; k.line([[x, y], [x + 1, y - 4]], '#e2c27a', 0.9, { o: 0.8 }); }
        },
      },
    },
    fall: {
      sky: ['#d6d0c0', 0.18], stain: ['#d9b98a', 0.05],
      map: { '#9a9a5a': '#c2a65c', '#a6a46a': '#c8ae64', '#7c9f86': '#b8a46c', '#6f8f5b': '#a69a5e', '#56705f': '#8f8a5a' },
      hide: ['seapink'],
      at: {
        point(k, hz) { roundTree(k, 224, hz + 13, 36, 14, '#5e5a4c', ['#d6aa3c', '#e6c25a', '#c99a34']); for (let i = 0; i < 4; i++) litter(k, 210 + k.rnd() * 28, hz + 16 + k.rnd() * 6, '#d6aa3c', 0.7); },
        // poison oak gone scarlet and toyon hung with red berries in the dry scrub
        headland(k, hz) {
          for (const [x, y, r, c] of [[268, hz + 30, 7, '#c0482e'], [290, hz + 22, 6, '#5f7448'], [312, hz + 14, 5, '#d0663a'], [252, hz + 34, 5, '#a83a2a']]) k.blob(x, y, r, r * 0.6, c, { lump: 0.2, n: 8, so: 0.12 });
          for (let i = 0; i < 5; i++) k.dot(286 + k.J(5), hz + 20 + k.J(2.4), 1.1, '#d0302a');
        },
        dunes(k, hz) { for (const [x, y] of [[44, hz + 100], [326, hz + 100], [200, hz + 94]]) { k.blob(x, y - 3, 6, 3.6, '#a8583a', { n: 8, lump: 0.2, so: 0.12 }); k.blob(x + 4, y - 4, 3.4, 2.4, '#c87a3a', { n: 6, sh: false }); } },
        mist(k, hz) { k.torn((x) => hz - 26 + Math.sin(x / 70 + 2) * 6, '#f4efe4', { o: 0.22, rim: false, jag: 2, bottom: hz + 4 }); },
      },
    },
  },
  desert_canyon: {
    winter: {
      sky: ['#8fbde6', 0.3], stain: ['#a8bcdc', 0.12],
      map: { '#b8963f': '#a89c74' },
      hide: ['ocoBloom'],
      at: {
        // the sky islands beyond the mesa (think the Santa Catalinas) white on top; nothing on the desert floor
        back(k, hz) {
          const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
          const y = (x) => hz - 56 - 30 * g(x, 150, 60) - 18 * g(x, 44, 36) - 12 * g(x, 250, 40) + Math.sin(x / 13) * 1.4 + Math.sin(x / 31) * 2.4;
          k.torn(y, '#b6b4d2', { jag: 1.1, so: 0.06 });
          capPeaks(k, y, -8, W + 8, hz - 72);
          k.torn((x) => y(x) + 10 + Math.sin(x / 40) * 2, '#c8c2d4', { o: 0.5, rim: false, jag: 1, bottom: hz });
        },
      },
    },
    spring: {
      map: { '#b8963f': '#9aa44a', '#e6b987': '#dfbe8c' },
      at: {
        // saguaro blossom: a crown of white flowers on the tip of every arm (late April to June)
        saguaro(k, hz) {
          const s = 0.78, x = 150, base = hz + 76;
          for (const [tx, ty] of [[x + 1 * s, base - 110 * s], [x - 26 * s, base - 82 * s], [x + 24 * s, base - 96 * s]]) for (let i = 0; i < 5; i++) { const fx = tx + (i - 2) * 2.6, fy = ty - 1 - (2 - Math.abs(i - 2)) * 1; k.blob(fx, fy, 2.3, 2, '#fbf8ee', { n: 6, so: 0.14 }); k.dot(fx, fy, 0.8, '#f2c14e'); }
          for (const [tx, ty] of [[92.2, hz - 6.2], [346.2, hz - 5.8]]) for (const dx of [-1.6, 0, 1.6]) k.dot(tx + dx, ty - 0.6, 1, '#fbf8ee');
        },
        // golden poppies, lupine and brittlebush after the winter rains
        flowers(k, hz) {
          for (const [x, y, r] of [[40, hz + 46, 12], [252, hz + 52, 10], [362, hz + 40, 9], [120, hz + 34, 8]]) { k.blob(x, y, r, r * 0.55, '#a9b48c', { lump: 0.2, n: 9, so: 0.14 }); for (let i = 0; i < 6; i++) daisy(k, x - r * 0.7 + i * r * 0.28, y - r * 0.45 - (i % 2) * 2, 1.8, '#f2cc2e', '#a8781e'); }
          for (const [cx, cy, n] of [[78, hz + 62, 8], [196, hz + 74, 6], [304, hz + 58, 7], [118, hz + 84, 6], [232, hz + 40, 5], [20, hz + 86, 5]]) for (let i = 0; i < n; i++) daisy(k, cx + k.J(16), cy + k.J(5), 2 + k.rnd() * 0.7, i % 4 ? '#f09a28' : '#f6b83a', '#d0701a');
          for (const [x, y] of [[60, hz + 86], [270, hz + 72], [212, hz + 92], [330, hz + 84], [166, hz + 60]]) flowerSpike(k, x, y, 12, '#7a5cc0', 4);
        },
      },
    },
    summer: {
      at: {
        // a monsoon thunderhead building over the mesa (July and August afternoons)
        back(k, hz) {
          if (k.tod === 'night') return;
          const cx = 196, b = hz - 56;
          for (const [dx, dy, r] of [[-46, -10, 20], [44, -8, 22], [0, -12, 26]]) k.blob(cx + dx, b + dy, r * 1.2, r * 0.7, '#cfc8d6', { lump: 0.1, n: 11, so: 0.05 });
          for (const [dx, dy, r] of [[-36, -26, 22], [34, -24, 24], [-12, -46, 26], [18, -64, 22], [-2, -84, 18], [-30, -62, 16], [40, -48, 18]]) k.blob(cx + dx, b + dy, r * 1.1, r * 0.9, '#f8f4ec', { lump: 0.1, n: 11, so: 0.06 });
          for (const [dx, dy, r] of [[-30, -16, 16], [26, -14, 18]]) k.blob(cx + dx, b + dy, r * 1.2, r * 0.5, '#e2dce4', { lump: 0.1, n: 10, sh: false, o: 0.8 });
        },
      },
    },
    fall: {
      stain: ['#f0c890', 0.04],
      map: { '#b8963f': '#c9a24a' },
      hide: ['ocoBloom'],
      at: {
        // Fremont cottonwoods along the wash turn gold; a velvet mesquite yellowing on the flat
        saguaro(k, hz) {
          roundTree(k, 236, hz + 18, 44, 16, '#8a7a66', ['#d9a52e', '#e8c050', '#c99028']);
          roundTree(k, 212, hz + 14, 30, 11, '#8a7a66', ['#e8c050', '#d9a52e', '#f0d070']);
          k.line([[44, hz + 52], [40, hz + 36], [26, hz + 28]], '#6b5a44', 2.4, { smooth: true, sh: true }); k.line([[40, hz + 38], [58, hz + 28]], '#6b5a44', 2, { smooth: true });
          for (const [x, y, r] of [[24, hz + 26, 12], [42, hz + 22, 13], [60, hz + 26, 11]]) k.blob(x, y, r, r * 0.45, '#b8b060', { lump: 0.2, n: 10, so: 0.14 });
          for (const [x, y] of [[30, hz + 24], [50, hz + 21], [62, hz + 25]]) k.dot(x, y, 2, '#d9c25a');
        },
        beside(k) { for (const [x, y] of [[358, 284], [326, 286], [342, 298]]) k.blob(x, y, 2.6, 3.4, '#9a2f5a', { n: 7, so: 0.16 }); },
      },
    },
  },
  english_hedgerow: {
    winter: {
      sky: ['#d6dce2', 0.5], stain: ['#c4cedc', 0.07],
      map: { '#4f7a4a': '#6c5652', '#5f8f55': '#6e5a54', '#7fa874': '#b0a3a3', '#6f9a68': '#a29494', '#e3cf7a': '#9a7c60', '#dac46c': '#8e7157', '#e8d58a': '#a88a6c', '#ddc777': '#9b7d61', '#b7d3aa': '#c6d0ca' },
      rules: [{ h: [60, 170], to: '#cbd4cd', t: 0.52 }],
      hide: ['wildflowers', 'beside', 'accent'],
      at: {
        // bare hedges studded with haws and holly berries
        // the far copse stands bare: dark trunks and branching twigs against the pale sky
        copse(k, hz) {
          for (const [x, h, w] of [[108, 30, 1.9], [124, 24, 1.5], [140, 34, 2.1], [172, 28, 1.7], [188, 33, 2], [204, 24, 1.5], [96, 20, 1.3]]) bareTree(k, x, hz - 4, h, w, '#4e3e3c');
        },
        hedges(k, hz) {
          [hz + 18, hz + 48, hz + 84].forEach((y1, r) => { for (let i = 0; i < 9 + r * 2; i++) k.dot(8 + k.rnd() * 374, y1 - 3 - r * 2 + k.J(2 + r * 2), 1.1 + r * 0.35, i % 3 ? '#b8262f' : '#d0402a'); });
        },
        cottage(k, hz) {
          const cx = 186, cy = hz + 40;
          k.cut([[cx, cy - 9.4, 1], [cx + 14, cy - 23, 1], [cx + 42, cy - 23, 1], [cx + 56, cy - 9.4, 1], [cx + 46, cy - 12.4], [cx + 34, cy - 14.4], [cx + 22, cy - 11.4], [cx + 10, cy - 13.4]], snowCol(k), { jit: 0.4, so: 0.1 });
          k.blob(cx + 38, cy - 25.4, 4.6, 1.8, snowCol(k), { n: 6, sh: false });
        },
        wall(k, hz) {
          const wy = hz + 112, gx = 130;
          snowOn(k, along(-6, gx, 9, () => wy - 25.4), 2.4); snowOn(k, along(gx + 68, W + 6, 9, () => wy - 25.4), 2.4);
          snowOn(k, along(gx + 6, gx + 62, 8, () => wy - 30), 1.6, { under: 0.6 });
        },
        beside(k) { borderYear(k, 'winter'); },
        accent(k) { roseAccent(k, '#7a6a4a', 'hips'); },
        rail(k) { for (let x0 = -8; x0 < W; x0 += 58) snowOn(k, along(x0, x0 + 30 + k.rnd() * 18, 6, (x) => RAIL_Y - 0.4 - (x + 8) / (W + 16)), 2.6); },
      },
    },
    spring: {
      sky: ['#bcdcf0', 0.15],
      map: { '#e3cf7a': '#f0dc3c', '#dac46c': '#e6cf30', '#e8d58a': '#a8d27c', '#ddc777': '#9cc96e', '#4f7a4a': '#5a8a48', '#5f8f55': '#6a9c58' },
      rules: [{ h: [60, 170], to: '#b4e07c', t: 0.25 }],
      hide: ['wildflowers', 'beside', 'accent'],
      at: {
        // May: the hawthorn hedges foam white
        hedges(k, hz) { [hz + 18, hz + 48, hz + 84].forEach((y1, r) => { for (let i = 0; i < 14 + r * 4; i++) k.dot(6 + k.rnd() * 378, y1 - 3 - r * 2.4 + k.J(2 + r * 2.4), 1.2 + r * 0.45 + k.rnd() * 0.5, i % 4 ? '#fbf8f0' : '#f6e6e8'); }); },
        sheep(k, hz) { for (const [x, y] of [[50, hz + 79], [108, hz + 81]]) { k.blob(x, y, 5.4, 3.8, '#fbf6ea', { n: 8, lump: 0.14, so: 0.16 }); k.blob(x + 5, y - 1.6, 2.2, 2.4, '#3b2f2a', { n: 6, sh: false }); k.line([[x - 2.4, y + 3], [x - 2.4, y + 6]], '#3b2f2a', 0.9); k.line([[x + 2.4, y + 3], [x + 2.4, y + 6]], '#3b2f2a', 0.9); } },
        // bluebells at the foot of the wall, primroses and cowslips in the grass
        meadow(k, hz) {
          const wy = hz + 112;
          for (let i = 0; i < 46; i++) { const x = k.rnd() * W; if (x > 128 && x < 196) continue; k.dot(x, wy + 4 + k.rnd() * 9, 1.4 + k.rnd() * 0.8, i % 3 ? '#6a6ad0' : '#8a7ee0'); }
          for (let i = 0; i < 9; i++) daisy(k, 14 + i * 42 + k.J(10), wy + 30 + k.rnd() * 12, 2.2, '#f6e68a', '#e8b83a');
        },
        beside(k) { borderYear(k, 'spring'); },
        accent(k) { roseAccent(k, '#7fb06a', 'buds'); },
      },
    },
    fall: {
      sky: ['#d8d4c8', 0.25], stain: ['#d9a870', 0.05],
      map: { '#4f7a4a': '#7a5634', '#5f8f55': '#9a6838', '#7fa874': '#b08a4c', '#6f9a68': '#9c7040', '#e3cf7a': '#d9c896', '#dac46c': '#cdbb88', '#e8d58a': '#a08066', '#ddc777': '#94765c' },
      rules: [{ h: [60, 170], to: '#b4ae6a', t: 0.3 }],
      hide: ['wildflowers', 'beside', 'accent'],
      at: {
        // blackberries (black, with a red unripe one) and scarlet haws and rose hips all along the russet hedges
        hedges(k, hz) {
          [hz + 18, hz + 48, hz + 84].forEach((y1, r) => {
            const s = 0.7 + r * 0.45;
            for (let i = 0; i < 7 + r * 3; i++) {
              const x = 8 + k.rnd() * 374, y = y1 - 3 - r * 2 + k.J(1.5 + r * 1.5);
              if (i % 2) blackberries(k, x, y, s);
              else for (let j = 0; j < 3; j++) k.blob(x + k.J(3.4 * s), y + k.J(2 * s), 1.2 * s, 1.5 * s, j % 2 ? '#c8302a' : '#d84a2a', { n: 6, sh: false });
            }
          });
        },
        // a bramble arching over the near wall, heavy with blackberries, and a briar with hips
        wall(k, hz) {
          const wy = hz + 112, top = wy - 26;
          for (const [x0, x1, hh] of [[-4, 56, 18], [30, 104, 14], [6, 88, 24]]) {
            k.line([[x0, top + 6], [(x0 + x1) / 2, top - hh], [x1, top + 4]], '#7a3a40', 1.6, { smooth: true, sh: true });
            for (let i = 1; i < 5; i++) { const t = i / 5, x = x0 + (x1 - x0) * t, y = top + 6 - hh * 4 * t * (1 - t) * 0.95; leafCut(k, x, y, 7, i % 2 ? -150 : -30, i % 3 ? '#6a7a3a' : '#a8503a', null, 0.45, { sh: false }); }
          }
          for (const [x, y] of [[14, top - 6], [30, top - 12], [46, top - 4], [62, top - 10], [80, top - 6], [96, top], [52, top - 16]]) blackberries(k, x, y, 1.5);
          k.line([[110, top + 4], [118, top - 10], [126, top - 4]], '#6a4a32', 1.2, { smooth: true });
          for (const [x, y] of [[116, top - 8], [122, top - 6], [112, top - 2]]) k.blob(x, y, 1.8, 2.4, '#d0402a', { n: 6, so: 0.16 });
        },
        meadow(k, hz) { const cols = ['#a8582c', '#c88a3a', '#8a4a2a', '#d0a040']; for (let i = 0; i < 12; i++) litter(k, 8 + k.rnd() * 374, hz + 132 + k.rnd() * 18, cols[i % 4], 0.9); },
        beside(k) { borderYear(k, 'fall'); },
        accent(k) { roseAccent(k, '#9a9a4a', 'hips'); },
      },
    },
  },
  outback_station: {
    summer: {
      // the hot wet: bleached sky, dry storm towers building, heat shimmer, the grass gone to straw and the dam low
      sky: ['#d2d8d6', 0.22], stain: ['#f2b070', 0.05],
      map: { '#d9b866': '#cfa460', '#b8963f': '#a8844a', '#8fa58a': '#97a088', '#a3b596': '#a7aa92', '#7f9a80': '#8a9482', '#9cb08f': '#a2a68c' },
      at: {
        // an anvil-topped thunderhead out beyond the range (they build and rumble, and mostly don't rain)
        back(k, hz) {
          if (k.tod === 'night') return;
          const cx = 196, b = hz - 6;
          // the anvil: a flat, wind-sheared top spreading out from the tower
          k.cut([[cx - 70, b - 104, 1], [cx - 40, b - 114], [cx + 6, b - 118], [cx + 44, b - 113], [cx + 62, b - 104, 1], [cx + 30, b - 98], [cx + 4, b - 94], [cx - 30, b - 97]], '#e6e0e0', { jit: 0.8, so: 0.08 });
          // the tower: heaped, shadowed cauliflower puffs over a dark flat base
          for (const [dx, dy, r] of [[-30, -14, 20], [0, -12, 22], [30, -14, 20], [-24, -36, 19], [4, -38, 21], [28, -36, 17], [-14, -58, 18], [14, -62, 18], [-4, -80, 17], [12, -88, 14]]) k.blob(cx + dx * 1.25, b + dy, r * 1.2, r * 0.86, dx < -10 ? '#f8f4ee' : '#ebe5e4', { lump: 0.1, n: 11, so: 0.07 });
          k.blob(cx, b - 2, 52, 7, '#b4acb6', { lump: 0.1, n: 10, sh: false });
        },
        mid(k, hz) {
          dam(k, hz, 0.25);
          if (k.tod !== 'day') return;
          // heat shimmer over the flat
          for (const [y, x0, x1] of [[hz - 4, -8, 140], [hz + 2, 200, W + 8], [hz + 10, 40, 260], [hz + 18, 230, W + 8], [hz + 24, -8, 120]]) k.line(along(x0, x1, 9, (x) => y + Math.sin(x / 6) * 1.3), '#fff6e6', 1.3, { smooth: true, o: 0.42, raw: true });
        },
      },
    },
    fall: {
      // autumn (March to May): the wet is over; a green flush through the grass on the red earth, water standing in the
      // dam and the claypans, and a soft, low golden light
      sky: ['#f2d4a0', 0.4], skyTop: false, stain: ['#f0bf72', 0.08],
      map: { '#d9b866': '#a9b65c', '#b8963f': '#6f9a3a', '#dd8a58': '#cf9462', '#d67c4b': '#c4844c', '#cf7145': '#b98048', '#c5683f': '#b0743e', '#e6a878': '#dcae7c', '#e3a074': '#d6aa7a' },
      at: {
        mid(k, hz) {
          // the green pick: broad soft flushes of new grass and herbage across the flat, tufts coming through
          for (const [x, y, rx, ry] of [[60, hz + 40, 70, 9], [168, hz + 50, 40, 6], [330, hz + 46, 76, 10], [96, hz + 62, 60, 8], [290, hz + 64, 46, 7], [24, hz + 70, 40, 6], [210, hz + 34, 36, 4]]) k.blob(x, y, rx, ry, '#93b25a', { lump: 0.22, n: 14, sh: false, o: 0.78 });
          for (let i = 0; i < 26; i++) { const x = 6 + k.rnd() * 378, y = hz + 32 + k.rnd() * 40; if (x > 176 && x < 236 && y > hz + 44) continue; tuft(k, x, y, 0.5 + k.rnd() * 0.3, i % 3 ? '#6f9a3a' : '#88b048'); }
          dam(k, hz, 1);
          // a claypan holding water out on the flat, the sky in it
          k.blob(318, hz + 30, 22, 2.6, '#9ac2cc', { lump: 0.06, n: 10, sh: false, o: 0.9 });
          k.line([[304, hz + 29.6], [322, hz + 29.2]], '#eef6f4', 0.7, { o: 0.8 });
          k.blob(64, hz + 34, 14, 1.8, '#9ac2cc', { lump: 0.06, n: 9, sh: false, o: 0.85 });
        },
        near(k, hz) { for (const [x, y, rx] of [[40, hz + 126, 50], [340, hz + 130, 56], [130, hz + 150, 40]]) k.blob(x, y, rx, rx * 0.16, '#8aaa52', { lump: 0.22, n: 12, sh: false, o: 0.7 }); },
      },
    },
    winter: {
      // winter (June to August): dry and cold-clear; a deep blue sky, the grass bleached to pale straw, dust on the
      // flat and a willy-willy spinning off the track, the dam low but clear, frost whitening the ground at dawn
      sky: ['#2f80d0', 0.42], stain: ['#c8d4e4', 0.06],
      map: { '#d9b866': '#ebe0bc', '#b8963f': '#cbbc8e', '#dd8a58': '#d8a07a', '#d67c4b': '#cc8c62', '#cf7145': '#c4845e', '#c5683f': '#b87c58', '#e6a878': '#e8c8a6', '#e3a074': '#e2bc98', '#c97b5a': '#bd8670', '#c2733f': '#bc8058' },
      at: {
        mid(k, hz) {
          // dust lying over the far flat
          k.torn((x) => hz + 2 + Math.sin(x / 50) * 2, '#efe0cc', { o: 0.22, rim: false, jag: 1.4, bottom: hz + 16 });
          // the grass gone to pale straw in bleached patches
          for (const [x, y, rx, ry] of [[60, hz + 42, 64, 8], [330, hz + 48, 70, 9], [100, hz + 64, 54, 7], [292, hz + 66, 40, 6]]) k.blob(x, y, rx, ry, '#efe6c8', { lump: 0.22, n: 14, sh: false, o: 0.55 });
          for (let i = 0; i < 18; i++) { const x = 6 + k.rnd() * 378, y = hz + 34 + k.rnd() * 38; if (x > 176 && x < 236 && y > hz + 44) continue; tuft(k, x, y, 0.5 + k.rnd() * 0.25, '#dccfa4'); }
          dam(k, hz, 0.62);
          if (k.tod === 'night') return;
          // a willy-willy lifting dust off the track
          for (let i = 0; i < 9; i++) { const t = i / 8, w = 2 + t * 8; k.blob(246 + Math.sin(t * 5) * 2.6, hz + 30 - t * 46, w, 3.4, '#dcc09c', { n: 8, sh: false, o: 0.62 - t * 0.32 }); }
          // frost: the whole flat pale and silvered in the early light, still a cool whiteness on it by day
          k.torn((x) => hz + 26 + Math.sin(x / 120 + 2) * 3, '#eef2f8', { o: k.tod === 'dawn' ? 0.3 : k.tod === 'day' ? 0.1 : 0.06, rim: false, jag: 1.2, bottom: hz + 74 });
          if (k.tod === 'dawn') for (let i = 0; i < 40; i++) { const x = k.rnd() * W, y = hz + 32 + k.rnd() * 44; k.line([[x, y], [x + k.J(1.4), y - 2.4]], '#f4f8fc', 0.9, { o: 0.8 }); }
        },
        near(k, hz) { if (k.tod === 'dawn' || k.tod === 'day') k.torn((x) => hz + 118 + Math.sin(x / 110 + 1) * 4, '#eef2f8', { o: k.tod === 'dawn' ? 0.28 : 0.1, rim: false, jag: 1.2 }); },
        beside(k) { if (k.tod === 'dawn') for (let i = 0; i < 24; i++) { const s = i % 2, x = s ? 330 + k.rnd() * 60 : k.rnd() * 60; k.dot(x, 330 + k.rnd() * 26, 0.9, '#eef3fa', { o: 0.8 }); } },
      },
    },
    spring: {
      sky: ['#78b8e4', 0.14],
      map: { '#d9b866': '#c4c070', '#b8963f': '#a0a048' },
      at: {
        // carpets of yellow and white everlastings (paper daisies), golden wattle in flower
        mid(k, hz) {
          dam(k, hz, 0.85);
          for (const [cx, cy, rx, ry, n] of [[64, hz + 58, 62, 13, 36], [152, hz + 66, 38, 8, 16], [338, hz + 60, 56, 12, 32], [300, hz + 42, 28, 6, 10], [108, hz + 40, 40, 6, 12]]) {
            k.blob(cx, cy, rx, ry, '#e8d68a', { lump: 0.2, n: 12, sh: false, o: 0.5 });
            for (let i = 0; i < n; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()); daisy(k, cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, 1.7 + k.rnd() * 0.7, ['#f6d034', '#fbf6ea', '#f2c81e', '#fbf6ea', '#f6d034', '#ec98b8'][i % 6], '#c8901e'); }
          }
          for (const [x, b, s] of [[70, hz + 40, 1], [326, hz + 36, 0.8]]) {
            k.line([[x, b], [x - 1, b - 14 * s]], '#5b4433', 2.4 * s, { sh: true });
            for (const [dx, dy, r] of [[-10, -18, 11], [9, -19, 10], [0, -27, 10], [-2, -16, 9]]) k.blob(x + dx * s, b + dy * s, r * s, r * 0.72 * s, '#7a8a4a', { lump: 0.18, n: 9, so: 0.12 });
            for (let i = 0; i < 16; i++) k.blob(x + k.J(16) * s, b - 20 * s + k.J(8) * s, 2.6 * s, 2.6 * s, i % 3 ? '#f2c81e' : '#f6dc5a', { n: 6, sh: false });
          }
        },
        beside(k) { for (const [x, y] of [[352, 330], [364, 322], [378, 328], [388, 318], [20, 340], [34, 334]]) for (let i = 0; i < 3; i++) k.blob(x + i * 3.4 - 3, y - (i % 2) * 3, 2.8, 2.8, i % 2 ? '#fbf6ea' : '#f2c81e', { n: 6, sh: false }); },
      },
    },
  },
  rainforest_lodge: {
    dry: {
      // the dry season: sun on the canopy, the falls down to a clear thin ribbon, trumpet trees in flower
      sky: ['#9fd8e8', 0.16], stain: ['#ffd890', 0.035],
      hide: ['falls'],
      at: {
        falls(k, hz) {
          k.poly([[168, hz + 26], [208, hz + 26], [214, hz + 112], [162, hz + 112]], '#7d8a7e', { jit: 1, so: 0.1 });
          for (const [x0, y0, x1, y1] of [[170, hz + 40, 206, hz + 44], [166, hz + 66, 210, hz + 62], [164, hz + 90, 212, hz + 94]]) k.line([[x0, y0], [x1, y1]], '#6a766c', 1.2, { o: 0.8 });
          k.blob(178, hz + 54, 6, 10, '#5f8f6a', { n: 8, sh: false, o: 0.8 }); k.blob(202, hz + 80, 5, 8, '#5f8f6a', { n: 8, sh: false, o: 0.8 });
          k.poly([[184, hz + 26], [193, hz + 26], [196, hz + 112], [181, hz + 112]], '#e8f6f4', { jit: 0.6, so: 0.08 });
          k.line([[188, hz + 30], [188.6, hz + 108]], '#c4e4e4', 1.2, { dash: '7 5' });
          k.blob(188, hz + 110, 8, 3, '#f4faf8', { n: 8, sh: false, o: 0.8 });
        },
        // pink and golden trumpet trees (tabebuia) flowering out of the canopy
        canopy(k, hz) {
          for (const [x, y, r, c, l] of [[72, hz + 24, 17, '#e070a8', '#f6b0d0'], [20, hz + 30, 13, '#e88ab8', '#f8c4dc'], [128, hz + 42, 14, '#f2c81e', '#f8e478'], [250, hz + 38, 13, '#e070a8', '#f6b0d0'], [366, hz + 26, 14, '#f2c81e', '#f8e478']]) {
            for (const [dx, dy, q] of [[-r * 0.5, r * 0.15, 0.6], [r * 0.5, r * 0.1, 0.62], [0, -r * 0.12, 0.7]]) k.blob(x + dx, y + dy, r * q, r * q * 0.72, c, { lump: 0.2, n: 9, so: 0.12 });
            for (let i = 0; i < 12; i++) { const a = k.rnd() * 6.28, d = Math.sqrt(k.rnd()) * r * 0.85; k.dot(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, 1 + k.rnd() * 1.1, i % 3 ? l : '#fbf3f6'); }
          }
        },
      },
    },
    green: {
      // the rains: cloud down on the ridges, everything lush, the falls in flood and running brown
      sky: ['#a6b4b2', 0.58], stain: ['#4f7f68', 0.03],
      rules: [{ h: [60, 170], to: '#2c9050', t: 0.24 }],
      hide: ['falls'],
      at: {
        back(k, hz) {
          if (k.tod !== 'night') k.torn((x) => 34 + Math.sin(x / 70) * 8, '#c3ccca', { o: 0.5, rim: false, jag: 2, bottom: hz - 20 });
          for (const [x, y, rx, ry, c] of [[300, 70, 76, 34, '#cdd5d3'], [210, 92, 66, 18, '#d9e0de'], [360, 104, 50, 16, '#c3ccca'], [120, 118, 60, 13, '#e2e8e6']]) k.blob(x, y, rx, ry, c, { lump: 0.1, n: 12, so: 0.07, o: k.tod === 'night' ? 0.5 : 0.95 });
          k.torn((x) => hz - 28 + Math.sin(x / 40 + 1) * 6, '#eef2ee', { o: 0.4, rim: false, jag: 2, bottom: hz - 6 });
        },
        falls(k, hz) {
          k.poly([[160, hz + 24], [216, hz + 24], [222, hz + 112], [154, hz + 112]], '#ccb38c', { jit: 0.8, so: 0.12 });
          for (const [x, w, c, o] of [[165, 2.6, '#f2e8d2', 0.8], [171, 1.6, '#a08058', 0.6], [178, 3.4, '#f6eedc', 0.75], [186, 1.4, '#a88660', 0.55], [193, 3, '#f2e8d2', 0.8], [201, 1.8, '#9a7a54', 0.55], [208, 2.8, '#f6eedc', 0.7], [214, 1.6, '#f2e8d2', 0.6]]) {
            const y0 = hz + 30 + k.rnd() * 14, y1 = hz + 70 + k.rnd() * 36, bend = (x - 188) * 0.16;
            k.line([[x, y0], [x + bend * 0.5 + k.J(1), (y0 + y1) / 2], [x + bend * ((y1 - hz) / 110), y1]], c, w, { smooth: true, o });
          }
          for (let x = 162; x < 214; x += 7) k.blob(x + 3, hz + 27 + k.J(1), 4.4, 2.4, '#f6efe0', { n: 7, sh: false, o: 0.9 });
          k.torn((x) => hz + 74 + Math.abs(x - 188) * 0.5 + Math.sin(x / 9) * 3, '#f2efe6', { o: 0.32, rim: false, jag: 2, bottom: hz + 112 });
          for (const [x, r] of [[158, 10], [176, 12], [196, 13], [216, 10], [232, 7], [146, 7]]) k.blob(x, hz + 108, r, r * 0.5, '#f4efe2', { n: 9, sh: false, o: 0.85 });
          k.torn((x) => hz + 92 + Math.sin(x / 20) * 3 + Math.abs(x - 188) * 0.25, '#eef0ea', { o: 0.35, rim: false, jag: 2, bottom: hz + 112 });
        },
        // the pool swollen and muddy
        pool(k, hz) { k.cut([[128, hz + 112, 1], [170, hz + 102], [222, hz + 104], [256, hz + 116, 1], [228, hz + 134], [158, hz + 136]], '#9a9a76', { jit: 0.8, so: 0.1 }); k.line([[150, hz + 116], [230, hz + 114]], '#e0dcc8', 1, { o: 0.7, dash: '9 6' }); },
        canopy(k, hz) { for (const [x, y, r] of [[48, hz + 30, 22], [334, hz + 32, 22], [276, hz + 46, 16], [104, hz + 46, 16]]) k.blob(x, y, r, r * 0.5, '#2f9a56', { lump: 0.16, n: 10, sh: false, o: 0.7 }); },
        clearing(k, hz) {
          for (const [x, y, rx] of [[150, hz + 150, 20], [236, hz + 156, 16], [92, hz + 146, 12], [300, hz + 148, 10], [196, hz + 142, 9]]) {
            k.blob(x, y, rx, rx * 0.2, '#8a9c8a', { n: 10, lump: 0.08, sh: false });
            k.line([[x - rx * 0.6, y - 0.6], [x + rx * 0.2, y - 1]], '#e8f4f0', 0.9, { o: 0.85 });
            k.raw(`<ellipse cx="${f(x + rx * 0.3)}" cy="${f(y)}" rx="${f(rx * 0.22)}" ry="${f(rx * 0.06)}" fill="none" stroke="${k.T('#e8f4f0')}" stroke-width=".6" opacity=".7"/>`);
          }
        },
      },
    },
  },
};

// ── the falling things: a transparent overlay for between the backdrop and the porch
const FX_SPEC = {
  eastern_backyard: { winter: { kind: 'snow', n: 34 }, spring: { kind: 'petal', n: 14, cols: ['#fbf1f3', '#f3c6d6', '#e9a3c4'] }, fall: { kind: 'leaf', n: 16, cols: ['#c8553d', '#e0823a', '#e8b84a', '#b8452f'] } },
  pacific_coast: { winter: { kind: 'drizzle', n: 24 }, spring: { kind: 'petal', n: 8, cols: ['#f3c6d6', '#e9829a', '#fbf1f3'] }, fall: { kind: 'leaf', n: 8, cols: ['#d6aa3c', '#e6c25a', '#c99a34'] } },
  desert_canyon: { fall: { kind: 'leaf', n: 6, cols: ['#e0b23a', '#d9a52e', '#f0d070'] } },
  english_hedgerow: { winter: { kind: 'snow', n: 20 }, spring: { kind: 'petal', n: 14, cols: ['#fbf8f0', '#f6e6e8', '#ffffff'] }, fall: { kind: 'leaf', n: 14, cols: ['#a8582c', '#c88a3a', '#8a4a2a', '#d0a040'] } },
  rainforest_lodge: { green: { kind: 'rain', n: 36 } },
  outback_station: {},
};
/** Suggested CSS for the overlay (seasonFxSVG puts it in a <style> of its own unless asked not to). */
export const SEASON_FX_CSS = '.season-fx .sfx-fall{animation:sfx-fall var(--t,10s) linear var(--d,0s) infinite}'
  + '.season-fx .sfx-spin{transform-box:fill-box;transform-origin:center;animation:sfx-spin calc(var(--t,10s) * .3) ease-in-out var(--d,0s) infinite alternate}'
  + '@keyframes sfx-fall{from{transform:translate(0,calc(-40px - var(--y,0px)))}to{transform:translate(var(--x,0px),calc(600px - var(--y,0px)))}}'
  + '@keyframes sfx-spin{from{transform:rotate(-50deg)}to{transform:rotate(60deg)}}'
  + '@media (prefers-reduced-motion:reduce){.season-fx .sfx-fall,.season-fx .sfx-spin{animation:none}}';

/**
 * seasonFxSVG(regionId, { season, timeOfDay = 'day', style = true }) -> a transparent full-bleed overlay (same viewBox and
 * "xMidYMax slice" as the backdrop) of gently falling things: snow (Eastern Backyard, English Hedgerow), drizzle (a
 * Pacific winter), blossom petals (spring), a few leaves (autumn), rain (the rainforest's green season). Under 40 small
 * shapes, each in a <g class="sfx-fall"> with --d (delay), --t (duration), --x (drift) and --y (resting height) custom
 * properties, so CSS alone animates it (SEASON_FX_CSS); with no animation the bits rest where they are drawn. A season
 * with nothing falling gives an empty overlay.
 */
export function seasonFxSVG(regionId, { season, timeOfDay = 'day', view, style = true } = {}) {
  const rid = pickRegion(regionId), tod = pickTime(timeOfDay), sea = pickSeason(rid, season);
  const vid = pickView(rid, view), vfx = vid && sea ? VIEW_ART[vid].fx : null;
  // a view may set its own falling things for a season (null: nothing falls there); otherwise the region's
  const spec = !sea ? null : vfx && sea in vfx ? vfx[sea] : FX_SPEC[rid][sea];
  const m = MOOD[tod], tint = (c) => mix(mix(c, m.c1, m.a1 * 0.7), m.c2, m.a2 * 0.7);
  const rnd = rngFrom(vid ? `${vid}|${sea}|fx` : `${rid}|${sea}|fx`);
  let body = '';
  if (spec) {
    const n = Math.min(spec.n, 38);
    for (let i = 0; i < n; i++) {
      const x = rnd() * W, y = rnd() * (H - 40), r = rnd();
      let shape, t, dx;
      if (spec.kind === 'snow') {
        const rr = 1.1 + r * 1.7;
        shape = `<circle r="${f(rr)}" fill="${tod === 'night' ? '#dfe8ff' : '#ffffff'}" opacity="${f(tod === 'night' ? 0.55 : 0.9)}"/>`;
        t = 9 + rnd() * 7; dx = (rnd() - 0.5) * 50;
      } else if (spec.kind === 'rain' || spec.kind === 'drizzle') {
        const L = spec.kind === 'rain' ? 14 + r * 10 : 7 + r * 5;
        shape = `<path d="M0 0l${f(-L * 0.18)} ${f(L)}" stroke="${tint('#e4eef0')}" stroke-width="${spec.kind === 'rain' ? 1.1 : 0.8}" stroke-linecap="round" opacity="${f(spec.kind === 'rain' ? 0.55 : 0.4)}"/>`;
        t = spec.kind === 'rain' ? 0.9 + rnd() * 0.5 : 1.8 + rnd() * 0.8; dx = spec.kind === 'rain' ? -60 : -30;
      } else {
        const col = tint(spec.cols[i % spec.cols.length]);
        shape = spec.kind === 'leaf'
          ? `<path class="sfx-spin" d="M-4.6 0Q-1 -3 4.6 0Q-1 3 -4.6 0Z" fill="${col}" transform="rotate(${Math.round(r * 360)})"/>`
          : `<ellipse class="sfx-spin" rx="2.4" ry="1.5" fill="${col}" opacity=".92" transform="rotate(${Math.round(r * 360)})"/>`;
        t = spec.kind === 'leaf' ? 11 + rnd() * 7 : 12 + rnd() * 8; dx = (rnd() - 0.3) * 90;
      }
      body += `<g class="sfx-fall sfx-${spec.kind}" style="--d:-${f(rnd() * t)}s;--t:${f(t)}s;--x:${f(dx)}px;--y:${f(y)}px"><g transform="translate(${f(x)} ${f(y)})">${shape}</g></g>`;
    }
  }
  return `${svgOpen('season-fx', ` data-region="${rid}" data-time="${tod}"${seaAttr(sea)} style="display:block;pointer-events:none"`)}${style && body ? `<style>${SEASON_FX_CSS}</style>` : ''}${body}</svg>`;
}

// ───────────────────────── public API ─────────────────────────
const FRAME_MARK = '<!--pb:frame-->';
const svgOpen = (cls, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="0 0 ${W} ${H}" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true"${extra}>`;
const pickTime = (t) => (TIMES_OF_DAY.includes(t) ? t : 'day');
const pickRegion = (r) => (REGION[r] ? r : 'eastern_backyard');
const pickView = (rid, v) => (v && v !== rid && VIEW_ART[v]?.region === rid ? v : null);

export function backdropSVG(regionId, { timeOfDay = 'day', season, view, porch: withPorch = true, foreground: withFg = !withPorch, rail = true, lights, lamps, items, hooks, holiday, year } = {}) {
  const rid = pickRegion(regionId), tod = pickTime(timeOfDay), sea = pickSeason(rid, season);
  // view: one of the region's other porch views (js/data/views.js); the classic view, an unknown id or another
  // region's view all draw the region's own scene exactly as before
  const vid = pickView(rid, view), V = vid ? VIEW_ART[vid] : null;
  const R = V ? V.R : REGION[rid];
  const k = V ? kit(vid, tod, sea, rid, { sid: vid }) : kit(rid, tod, sea, rid);
  sky(k, R);
  at(k, 'back');
  (V ? V.scene : SCENE[rid])(k, R);
  at(k, 'front');
  // night: a soft veil so the ground sits back behind the porch
  if (tod === 'night') k.raw(`<rect x="-8" y="${R.hz + 40}" width="${W + 16}" height="${H}" fill="#0f1530" opacity=".1"/>`);
  if (!withPorch && withFg) {
    // what grows beside the porch belongs to the region (its seasons too), whichever view is beyond it
    if (V) { const kf = kit(vid + ':fg', tod, sea, rid); foreground(kf, REGION[rid]); const o = kf.out(); k.raw((o.defs ? `<defs>${o.defs}</defs>` : '') + o.body); }
    else foreground(k, R);
  }
  fibres(k);
  if (withPorch) { const kp = porchKit(rid, tod, sea); porch(kp, REGION[rid], { rail, lights, lamps, items, hooks, holiday, year }); const p = kp.out(); k.raw((p.defs ? `<defs>${p.defs}</defs>` : '') + p.body.replace(FRAME_MARK, '')); }
  const { defs, body } = k.out();
  return `${svgOpen('backdrop-art', ` data-region="${rid}" data-time="${tod}"${seaAttr(sea)}${vid ? ` data-view="${vid}"` : ''} style="display:block"`)}${defs ? `<defs>${defs}</defs>` : ''}${body.replace(FRAME_MARK, '')}</svg>`;
}
const porchKit = (rid, tod, sea) => kit(rid + ':porch', tod, sea, rid, { stainAt: 0.5, grade: false });
const seaAttr = (sea) => (sea ? ` data-season="${sea}"` : '');

/**
 * The porch in two layers, for scenes that put distant birds between them:
 *   floor: what grows beside the porch, the railing, the boards, rug and lamplight pools
 *   frame: the posts, the roof beam and eave, string lights, hooks and the feeder bracket
 * Both are transparent SVGs in the same viewBox as backdropSVG (draw the view with
 * backdropSVG(id, { porch: false, foreground: false }) under them). Stacked in order they look exactly
 * like backdropSVG with the porch.
 */
export function porchLayersSVG({ regionId, timeOfDay = 'day', season, rail = true, lights, lamps, items, hooks, holiday, year, night } = {}) {
  const rid = pickRegion(regionId), tod = pickTime(timeOfDay), sea = pickSeason(rid, season);
  const k = porchKit(rid, tod, sea);
  porch(k, REGION[rid], { rail, lights, lamps, items, hooks, holiday, year, night });
  const { defs, body } = k.out();
  const [floor, frame] = body.split(FRAME_MARK);
  // the frame gets its own copy of the shared gradients, under ids of its own (no duplicate ids)
  const uidRe = new RegExp(`${k.uid}(?![0-9])`, 'g');
  const fdefs = defs.replace(uidRe, k.uid + 'f'), fbody = (frame || '').replace(uidRe, k.uid + 'f');
  const open = (cls) => svgOpen(cls, ` data-region="${rid}" data-time="${tod}"${seaAttr(sea)} style="display:block"`);
  return {
    floor: `${open('porch-art porch-floor')}${defs ? `<defs>${defs}</defs>` : ''}${floor}</svg>`,
    frame: `${open('porch-art porch-frame')}${fdefs ? `<defs>${fdefs}</defs>` : ''}${fbody}</svg>`,
  };
}

export function porchSVG({ regionId, timeOfDay = 'day', season, rail = true, lights, lamps, items, hooks, holiday, year, night } = {}) {
  const rid = pickRegion(regionId), tod = pickTime(timeOfDay), sea = pickSeason(rid, season);
  const k = porchKit(rid, tod, sea);
  porch(k, REGION[rid], { rail, lights, lamps, items, hooks, holiday, year, night });
  const { defs, body } = k.out();
  return `${svgOpen('porch-art', ` data-region="${rid}" data-time="${tod}"${seaAttr(sea)} style="display:block"`)}${defs ? `<defs>${defs}</defs>` : ''}${body.replace(FRAME_MARK, '')}</svg>`;
}

// ───────────────────────── feeder cam backdrops ─────────────────────────
// camBackdropSVG(locationId, { regionId, timeOfDay }) -> the third, non-editable depth of the livestream cam: an
// out-of-focus natural background (soft shapes, a heavy blur and bokeh), 400x300, "xMidYMid slice".
// locationId: 'backyard' (lawn, fence, a shrub border) | 'woodland_edge' (meadow meeting a tree line) |
// 'deep_forest' (mossy trunks and shafts of light). The region's palette tints the sky and the greens.
const CAM_TOD = { dawn: ['#f6b9a4', 0.18], day: null, dusk: ['#e0805a', 0.22], night: ['#1b2550', 0.5] };
const camCache = new Map();
function camRnd(seed) { let a = 2166136261 >>> 0; for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 16777619); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function camMix(a, b, k) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
export function camBackdropSVG(locationId = 'backyard', { regionId = 'eastern_backyard', timeOfDay = 'day', palette } = {}) {
  const key = `${locationId}|${regionId}|${timeOfDay}`;
  if (camCache.has(key)) return camCache.get(key);
  const pal = palette || CAM_PAL[regionId] || CAM_PAL.eastern_backyard;
  const r = camRnd(key), id = 'cb' + (++UID);
  const WD = 400, HT = 300;
  const sky = locationId === 'deep_forest' ? camMix(pal.sky, '#4f6b4a', 0.55) : pal.sky;
  const green = pal.ground, greenD = camMix(pal.ground, '#1f2a1c', 0.35), greenL = camMix(pal.ground, '#f4f0d8', 0.3);
  let far = '', mid = '', bokeh = '';
  if (locationId === 'backyard') {
    far += `<rect x="0" y="150" width="${WD}" height="150" fill="${greenL}"/>`;
    for (let i = 0; i < 7; i++) { const x = i * 64 + r() * 20; far += `<ellipse cx="${x}" cy="${120 + r() * 20}" rx="${50 + r() * 30}" ry="${40 + r() * 20}" fill="${camMix(green, sky, 0.25 + r() * 0.2)}"/>`; }
    // a soft picket fence and the corner of a shed
    far += `<rect x="250" y="60" width="120" height="90" fill="${camMix(pal.accent, '#f4efe2', 0.55)}"/><path d="M240 64 L310 30 L380 64 Z" fill="${camMix(pal.accent, '#3b2f2a', 0.2)}"/>`;
    for (let x = -10; x < WD; x += 22) mid += `<rect x="${x}" y="${132 + (x % 3)}" width="14" height="46" rx="5" fill="#f4efe2" opacity=".9"/>`;
    mid += `<rect x="0" y="146" width="${WD}" height="6" fill="#efe8da" opacity=".9"/>`;
    for (let i = 0; i < 5; i++) mid += `<ellipse cx="${r() * WD}" cy="${176 + r() * 12}" rx="${30 + r() * 30}" ry="${18 + r() * 10}" fill="${camMix(green, '#2f4a2a', 0.2 + r() * 0.2)}"/>`;
  } else if (locationId === 'woodland_edge') {
    far += `<rect x="0" y="160" width="${WD}" height="140" fill="${camMix(greenL, '#e8d9a0', 0.25)}"/>`;
    for (let i = 0; i < 9; i++) { const x = i * 50 + r() * 20; far += `<rect x="${x}" y="40" width="${8 + r() * 10}" height="140" fill="${camMix('#6b5a48', sky, 0.35)}"/><ellipse cx="${x + 6}" cy="${60 + r() * 40}" rx="${36 + r() * 20}" ry="${44 + r() * 20}" fill="${camMix(green, sky, 0.18 + r() * 0.2)}"/>`; }
    for (let i = 0; i < 12; i++) mid += `<ellipse cx="${r() * WD}" cy="${168 + r() * 20}" rx="${10 + r() * 16}" ry="${6 + r() * 6}" fill="${camMix('#e8d9a0', green, r() * 0.6)}"/>`;
    for (let i = 0; i < 6; i++) mid += `<circle cx="${r() * WD}" cy="${170 + r() * 20}" r="${2 + r() * 2}" fill="${['#fbf6ea', '#f2c14e', '#eba59c'][i % 3]}"/>`;
  } else {
    far += `<rect x="0" y="150" width="${WD}" height="150" fill="${camMix(greenD, '#3a3a24', 0.3)}"/>`;
    for (let i = 0; i < 6; i++) far += `<path d="M${40 + i * 70 + r() * 20} 0 L${10 + i * 70} 300 L${90 + i * 70} 300 Z" fill="#fff6d0" opacity=".07"/>`;
    for (let i = 0; i < 11; i++) { const x = i * 38 + r() * 14, w = 12 + r() * 22; far += `<rect x="${x}" y="-10" width="${w}" height="220" fill="${camMix('#4a3b2c', sky, 0.15 + r() * 0.35)}"/>`; }
    for (let i = 0; i < 8; i++) mid += `<ellipse cx="${r() * WD}" cy="${40 + r() * 60}" rx="${50 + r() * 40}" ry="${28 + r() * 20}" fill="${camMix(greenD, sky, r() * 0.3)}" opacity=".9"/>`;
    for (let i = 0; i < 6; i++) mid += `<ellipse cx="${r() * WD}" cy="${190 + r() * 20}" rx="${30 + r() * 30}" ry="${14 + r() * 8}" fill="${camMix(green, '#9cb67a', 0.3)}"/>`;
  }
  // bokeh: soft out-of-focus light dots
  for (let i = 0; i < 16; i++) { const rr = 5 + r() * 12; bokeh += `<circle cx="${r() * WD}" cy="${r() * 200}" r="${rr}" fill="${timeOfDay === 'night' ? '#ffe7a8' : '#fffbe8'}" opacity="${0.12 + r() * 0.22}"/>`; }
  const tint = CAM_TOD[timeOfDay] ? `<rect width="${WD}" height="${HT}" fill="${CAM_TOD[timeOfDay][0]}" opacity="${CAM_TOD[timeOfDay][1]}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WD} ${HT}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
    + `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${camMix(sky, '#ffffff', 0.25)}"/><stop offset="1" stop-color="${sky}"/></linearGradient>`
    + `<filter id="${id}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter><filter id="${id}c" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.5"/></filter></defs>`
    + `<rect width="${WD}" height="${HT}" fill="url(#${id}s)"/><g filter="url(#${id}b)">${far}</g><g filter="url(#${id}c)">${mid}</g>${bokeh}${tint}</svg>`;
  if (camCache.size > 40) camCache.clear();
  camCache.set(key, svg);
  return svg;
}
const CAM_PAL = {
  eastern_backyard: { sky: '#bfdcec', ground: '#7fa468', accent: '#c8452f' }, pacific_coast: { sky: '#c3d6d8', ground: '#4f7566', accent: '#e2903a' },
  desert_canyon: { sky: '#f3d2a2', ground: '#9a8a5a', accent: '#3f9a94' }, english_hedgerow: { sky: '#cfd9dc', ground: '#6f9160', accent: '#d9673c' },
  rainforest_lodge: { sky: '#bfe3cf', ground: '#2f7a55', accent: '#ef5d8a' }, outback_station: { sky: '#f6c9a0', ground: '#9a7a48', accent: '#e77f9c' },
};

// camNearBackdropSVG(locationId, { regionId, timeOfDay }) -> the feeder cam's backdrop shot CLOSE: the lens is a
// metre from the food, so the background is big soft shapes right behind the setup (a fence and a climbing rose in the
// Back Garden, fat tree trunks and ferns at the Woodland Edge, a huge mossy trunk in the Deep Forest), heavily blurred,
// with bokeh. It gets greener and closer from the garden to the forest. 400x300, "xMidYMax slice" (the cam crops the top).
const nearCache = new Map();
export function camNearBackdropSVG(locationId = 'backyard', { regionId = 'eastern_backyard', timeOfDay = 'day', palette } = {}) {
  const key = `${locationId}|${regionId}|${timeOfDay}`;
  if (nearCache.has(key)) return nearCache.get(key);
  const pal = palette || CAM_PAL[regionId] || CAM_PAL.eastern_backyard;
  const r = camRnd('near' + key), id = 'cn' + (++UID);
  const WD = 400, HT = 300;
  const green = pal.ground, greenD = camMix(pal.ground, '#1f2a1c', 0.4), greenL = camMix(pal.ground, '#f4f0d8', 0.35);
  let sky = pal.sky, far = '', near = '', bokeh = '', glow = '#fffbe8';
  if (locationId === 'backyard') {
    // far: soft garden trees; near: a big weathered fence right behind the step with a climbing rose and a shrub
    far += `<rect x="0" y="130" width="${WD}" height="170" fill="${greenL}"/>`;
    for (let i = 0; i < 8; i++) far += `<ellipse cx="${i * 58 + r() * 20}" cy="${70 + r() * 30}" rx="${46 + r() * 26}" ry="${40 + r() * 18}" fill="${camMix(green, sky, 0.2 + r() * 0.25)}"/>`;
    const fence = camMix(pal.accent, '#efe6d6', 0.72), fenceD = camMix(fence, '#5a4636', 0.25);
    for (let x = -6; x < WD + 30; x += 44) near += `<path d="M${x} 236 L${x} ${92 + (x % 7)} L${x + 17} ${78 + (x % 5)} L${x + 34} ${92 + (x % 7)} L${x + 34} 236 Z" fill="${fence}"/><path d="M${x + 30} 236 L${x + 30} 96 L${x + 34} 96 L${x + 34} 236 Z" fill="${fenceD}" opacity=".5"/>`;
    near += `<rect x="-10" y="118" width="${WD + 20}" height="12" fill="${fenceD}" opacity=".7"/><rect x="-10" y="196" width="${WD + 20}" height="12" fill="${fenceD}" opacity=".7"/>`;
    near += `<ellipse cx="40" cy="214" rx="90" ry="62" fill="${camMix(green, '#2f4a2a', 0.25)}"/><ellipse cx="370" cy="226" rx="80" ry="50" fill="${camMix(green, '#2f4a2a', 0.15)}"/>`;
    for (let i = 0; i < 9; i++) near += `<ellipse cx="${250 + r() * 140}" cy="${100 + r() * 90}" rx="${16 + r() * 18}" ry="${12 + r() * 12}" fill="${camMix(green, '#3d5a32', 0.3)}"/>`;
    for (let i = 0; i < 12; i++) near += `<circle cx="${240 + r() * 160}" cy="${96 + r() * 110}" r="${5 + r() * 6}" fill="${['#e88a8a', '#f4b6b0', '#d96a6f'][i % 3]}"/>`;
    for (let i = 0; i < 8; i++) near += `<circle cx="${r() * 120}" cy="${180 + r() * 60}" r="${4 + r() * 5}" fill="${['#fbf6ea', '#f2c14e'][i % 2]}"/>`;
    near += `<rect x="-10" y="236" width="${WD + 20}" height="70" fill="${camMix(green, '#9cb67a', 0.25)}"/>`;
  } else if (locationId === 'woodland_edge') {
    sky = camMix(pal.sky, '#e9f0c8', 0.35); glow = '#fff3c4';
    far += `<rect x="0" y="150" width="${WD}" height="150" fill="${camMix(greenL, '#e8d9a0', 0.3)}"/>`;
    for (let i = 0; i < 9; i++) far += `<ellipse cx="${i * 50 + r() * 20}" cy="${50 + r() * 60}" rx="${40 + r() * 24}" ry="${44 + r() * 24}" fill="${camMix(green, sky, 0.15 + r() * 0.25)}"/>`;
    for (let i = 0; i < 6; i++) far += `<rect x="${i * 72 + r() * 30}" y="20" width="${8 + r() * 8}" height="170" fill="${camMix('#6b5a48', sky, 0.4)}"/>`;
    // two fat trunks close behind, a sunny gap between, ferns at their feet
    for (const [x, w] of [[-14, 78], [300, 92]]) near += `<rect x="${x}" y="-10" width="${w}" height="260" fill="${camMix('#5a4636', green, 0.2)}"/><rect x="${x + w * 0.62}" y="-10" width="${w * 0.22}" height="260" fill="${camMix('#5a4636', '#fff3c4', 0.25)}"/>`;
    near += `<rect x="168" y="-10" width="26" height="240" fill="${camMix('#6b5a48', sky, 0.25)}"/>`;
    for (let i = 0; i < 10; i++) near += `<ellipse cx="${r() * WD}" cy="${-10 + r() * 60}" rx="${40 + r() * 30}" ry="${24 + r() * 16}" fill="${camMix(green, '#3d5a32', 0.15 + r() * 0.2)}"/>`;
    for (let i = 0; i < 14; i++) near += `<ellipse cx="${r() * WD}" cy="${200 + r() * 40}" rx="${24 + r() * 24}" ry="${14 + r() * 12}" fill="${camMix(green, '#4f7a3a', r() * 0.5)}"/>`;
    for (let i = 0; i < 9; i++) near += `<circle cx="${80 + r() * 240}" cy="${170 + r() * 50}" r="${3 + r() * 3}" fill="${['#fbf6ea', '#f2c14e', '#c9b7e8'][i % 3]}"/>`;
  } else {
    sky = camMix(pal.sky, '#3f5a3a', 0.6); glow = '#f6f0b0';
    far += `<rect x="0" y="0" width="${WD}" height="${HT}" fill="${camMix(greenD, '#2a3a26', 0.3)}"/>`;
    for (let i = 0; i < 9; i++) { const x = i * 48 + r() * 16, w = 16 + r() * 24; far += `<rect x="${x}" y="-10" width="${w}" height="200" fill="${camMix('#3e3226', sky, 0.2 + r() * 0.3)}"/>`; }
    for (let i = 0; i < 5; i++) far += `<path d="M${60 + i * 80 + r() * 20} -10 L${20 + i * 80} 300 L${110 + i * 80} 300 Z" fill="#fff6d0" opacity=".09"/>`;
    // a huge fallen trunk furred with moss, right behind the setup
    near += `<path d="M-20 116 Q200 96 420 112 L420 222 Q200 230 -20 224 Z" fill="${camMix('#3e5a2c', green, 0.35)}"/>`;
    near += `<path d="M-20 116 Q200 96 420 112 L420 134 Q200 120 -20 140 Z" fill="${camMix('#8fb36a', green, 0.3)}"/>`;
    for (let i = 0; i < 18; i++) near += `<ellipse cx="${r() * WD}" cy="${120 + r() * 90}" rx="${12 + r() * 20}" ry="${6 + r() * 8}" fill="${camMix('#7fa45a', '#3e5a2c', r())}"/>`;
    near += `<ellipse cx="300" cy="150" rx="34" ry="9" fill="#c99a63"/><ellipse cx="300" cy="146" rx="26" ry="5" fill="#e0bb84"/>`;
    for (let i = 0; i < 14; i++) near += `<ellipse cx="${r() * WD}" cy="${222 + r() * 40}" rx="${26 + r() * 26}" ry="${14 + r() * 12}" fill="${camMix(green, '#3d6a32', r() * 0.6)}"/>`;
  }
  for (let i = 0; i < 18; i++) { const rr = 5 + r() * 13; bokeh += `<circle cx="${r() * WD}" cy="${30 + r() * 190}" r="${rr}" fill="${timeOfDay === 'night' ? '#ffe7a8' : glow}" opacity="${0.1 + r() * 0.22}"/>`; }
  const tint = CAM_TOD[timeOfDay] ? `<rect width="${WD}" height="${HT}" fill="${CAM_TOD[timeOfDay][0]}" opacity="${CAM_TOD[timeOfDay][1]}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WD} ${HT}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">`
    + `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${camMix(sky, '#ffffff', 0.3)}"/><stop offset="1" stop-color="${sky}"/></linearGradient>`
    + `<filter id="${id}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter><filter id="${id}c" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.2"/></filter></defs>`
    + `<rect width="${WD}" height="${HT}" fill="url(#${id}s)"/><g filter="url(#${id}b)">${far}</g><g filter="url(#${id}c)">${near}</g>${bokeh}${tint}</svg>`;
  if (nearCache.size > 40) nearCache.clear();
  nearCache.set(key, svg);
  return svg;
}

// camSetupBackdropSVG(locationId, { regionId, timeOfDay, stageId }) -> the feeder cam's close backdrop (camNearBackdropSVG)
// with a blurred layer that belongs to the setup and the place, so a new setup changes the mood even before the cam
// moves to a new location: a birch by the fence for the Mossy Log, hollyhocks for the Stump Spread, an ivy arbour for
// the Woodland Buffet, a lilac and a weeping willow for the Forest Banquet. The Woodland Edge also gets its warm low sun
// (a golden wash and light shafts through the trunks), so it reads sunny instead of murky.
const setupCache = new Map();
export function camSetupBackdropSVG(locationId = 'backyard', { regionId = 'eastern_backyard', timeOfDay = 'day', stageId = 'tray' } = {}) {
  const base = camNearBackdropSVG(locationId, { regionId, timeOfDay });
  const key = `${locationId}|${regionId}|${timeOfDay}|${stageId}`;
  if (setupCache.has(key)) return setupCache.get(key);
  const pal = CAM_PAL[regionId] || CAM_PAL.eastern_backyard, green = pal.ground;
  const r = camRnd('setup' + key), id = 'cs' + (++UID);
  let o = '', sharp = '';
  if (locationId === 'backyard') {
    if (stageId === 'log_table') {
      // a young birch just behind the fence on the left, its leaves catching the light
      o += `<rect x="58" y="-10" width="20" height="250" fill="#ece6da"/><path d="M60 40 h10 M64 90 h12 M60 150 h8 M66 200 h10" stroke="#3b3430" stroke-width="4"/>`;
      for (let i = 0; i < 16; i++) o += `<ellipse cx="${10 + r() * 150}" cy="${-10 + r() * 90}" rx="${18 + r() * 16}" ry="${12 + r() * 10}" fill="${camMix(green, '#c9d98a', 0.2 + r() * 0.4)}"/>`;
    } else if (stageId === 'stump_spread') {
      // hollyhocks along the fence: tall spires of pink and cream
      for (const [x, c] of [[30, '#e99ab0'], [92, '#f4e3c2'], [318, '#d9748f'], [372, '#f2b9c6']]) {
        o += `<rect x="${x - 2}" y="70" width="4" height="170" fill="${camMix(green, '#3d5a32', 0.3)}"/>`;
        for (let k = 0; k < 7; k++) o += `<circle cx="${x + (k % 2 ? 8 : -8)}" cy="${80 + k * 21}" r="${14 - k * 0.8}" fill="${c}"/>`;
      }
    } else if (stageId === 'garden_buffet') {
      // an ivy-covered arbour arching over the plank, the fence half hidden
      o += `<path d="M20 250 L20 60 Q200 -30 380 60 L380 250" fill="none" stroke="#8a6644" stroke-width="16"/>`;
      for (let i = 0; i < 34; i++) { const t = r(), x = 20 + t * 360, y = 60 - Math.sin(t * Math.PI) * 70 + (r() - 0.3) * 40; o += `<ellipse cx="${x}" cy="${y}" rx="${10 + r() * 10}" ry="${7 + r() * 6}" fill="${camMix(green, '#2f5a2a', 0.2 + r() * 0.3)}"/>`; }
      for (let i = 0; i < 14; i++) o += `<ellipse cx="${(i % 2 ? 380 : 20) + (r() - 0.5) * 30}" cy="${80 + r() * 160}" rx="${9 + r() * 8}" ry="${6 + r() * 6}" fill="${camMix(green, '#2f5a2a', 0.3)}"/>`;
    } else if (stageId === 'grand_banquet') {
      // a lilac bush and the long curtain of a weeping willow
      for (let i = 0; i < 40; i++) o += `<path d="M${200 + i * 6} -10 Q${190 + i * 6 + r() * 10} 80 ${180 + i * 6} ${120 + r() * 80}" stroke="${camMix(green, '#b8cf74', 0.3 + r() * 0.3)}" stroke-width="${3 + r() * 3}" fill="none"/>`;
      for (let i = 0; i < 22; i++) o += `<ellipse cx="${10 + r() * 140}" cy="${90 + r() * 110}" rx="${8 + r() * 10}" ry="${10 + r() * 12}" fill="${['#b69ad6', '#cdb6e6', '#9d7fc4'][i % 3]}"/>`;
    }
  } else if (locationId === 'woodland_edge') {
    // the low sun through the trunks: light shafts, a warm haze, a bright meadow gap
    for (let i = 0; i < 4; i++) o += `<path d="M${120 + i * 50} -20 L${70 + i * 60} 320 L${110 + i * 62} 320 L${150 + i * 50} -20 Z" fill="#fff4c8" opacity=".22"/>`;
    o += `<ellipse cx="230" cy="150" rx="120" ry="70" fill="#fff1b8" opacity=".35"/>`;
    sharp += `<rect width="400" height="300" fill="url(#${id}g)"/>`;
  }
  if (!o && !sharp) { setupCache.set(key, base); return base; }
  const defs = `<defs><filter id="${id}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="5"/></filter>`
    + `<radialGradient id="${id}g" cx=".62" cy=".25" r=".8"><stop offset="0" stop-color="#fff6d2" stop-opacity=".45"/><stop offset=".55" stop-color="#ffe9a8" stop-opacity=".18"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>`;
  // drawn over the base's time-of-day tint, so it fades with the light instead of being tinted twice
  const op = { night: 0.3, dusk: 0.7, dawn: 0.8 }[timeOfDay] || 0.9;
  const svg = base.replace(/<\/svg>$/, `${defs}<g filter="url(#${id}b)" opacity="${op}">${o}</g>${timeOfDay === 'night' ? '' : sharp}</svg>`);
  if (setupCache.size > 40) setupCache.clear();
  setupCache.set(key, svg);
  return svg;
}

// ───────────── v9: three clearly different places for the feeder cam ─────────────
// camPlaceSVG(locationId, { regionId, timeOfDay }) -> the cam's backdrop (400x300, "xMidYMax slice"), out of focus:
//   'backyard'      the Back Garden: a board fence with a painted shed and its window, a flower border, a lawn; soft, homely light
//   'woodland_edge' a sunny meadow edge: tall golden grass and poppies, a berry hedge, the tree line beyond, a low warm sun
//   'deep_forest'   a dim mossy forest: tall dark trunks running out of frame, ferns, moss mounds, slanting shafts of light
// camPlaceFrontSVG(locationId, { regionId, timeOfDay }) -> a soft out-of-focus frame right in front of the lens (bottom
//   corners only, never over the food): garden daisies, meadow grass blades, forest fern fronds. pointer-events none.
// camPlaceLight(locationId, timeOfDay) -> {filter, overlay} CSS strings: how the light falls on the setup at that place.
const placeCache = new Map();
function placeDefs(id) {
  return `<filter id="${id}f" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7"/></filter>`
    + `<filter id="${id}m" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.4"/></filter>`
    + `<filter id="${id}n" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter>`;
}
export function camPlaceSVG(locationId = 'backyard', { regionId = 'eastern_backyard', timeOfDay = 'day' } = {}) {
  const key = `${locationId}|${regionId}|${timeOfDay}`;
  if (placeCache.has(key)) return placeCache.get(key);
  const pal = CAM_PAL[regionId] || CAM_PAL.eastern_backyard;
  const r = camRnd('place' + key), id = 'cp' + (++UID);
  const WD = 400, HT = 300;
  const green = pal.ground;
  let sky1, sky2, far = '', mid = '', near = '', glow = '#fffbe8', extraDefs = '', top = '';
  if (locationId === 'woodland_edge') {
    // a bright, warm meadow: the sun low on the right, the tree line far off, a berry hedge, a sea of tall grass
    sky1 = camMix(pal.sky, '#fff2c4', 0.45); sky2 = camMix(pal.sky, '#f6e3a4', 0.35); glow = '#fff1b0';
    extraDefs = `<radialGradient id="${id}sun" cx=".78" cy=".12" r=".6"><stop offset="0" stop-color="#fff7d6" stop-opacity=".95"/><stop offset=".35" stop-color="#ffe9a0" stop-opacity=".45"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>`;
    far += `<rect width="${WD}" height="${HT}" fill="url(#${id}sun)"/>`;
    const line = camMix(green, '#4a6a3a', 0.35);
    for (let i = 0; i < 12; i++) far += `<ellipse cx="${i * 36 + r() * 16}" cy="${78 + r() * 18}" rx="${26 + r() * 18}" ry="${30 + r() * 16}" fill="${camMix(line, sky1, 0.25 + r() * 0.2)}"/>`;
    far += `<rect x="0" y="92" width="${WD}" height="210" fill="${camMix(green, '#e3cf86', 0.45)}"/>`;
    // the hedge: a long rounded band, dark green, white blossom and red berries
    const hedge = camMix(green, '#2f4f26', 0.35);
    for (let i = 0; i < 14; i++) mid += `<ellipse cx="${i * 31 + r() * 10}" cy="${118 + r() * 8}" rx="${24 + r() * 10}" ry="${22 + r() * 8}" fill="${camMix(hedge, '#5d7f3c', r() * 0.4)}"/>`;
    for (let i = 0; i < 26; i++) mid += `<circle cx="${r() * WD}" cy="${102 + r() * 34}" r="${2 + r() * 2.2}" fill="${i % 3 ? '#c8452f' : '#fbf6ea'}"/>`;
    mid += `<rect x="0" y="134" width="${WD}" height="170" fill="${camMix(green, '#d8c070', 0.5)}"/>`;
    // tall grass blades and seed heads, golden in the sun, poppies and cornflowers among them
    for (let i = 0; i < 70; i++) {
      const x = r() * WD, b = 150 + r() * 110, h = 40 + r() * 70, lean = (r() - 0.5) * 22;
      near += `<path d="M${x.toFixed(1)} ${b.toFixed(1)} q${(lean / 2).toFixed(1)} ${(-h / 2).toFixed(1)} ${lean.toFixed(1)} ${(-h).toFixed(1)}" stroke="${camMix('#c9b25a', green, r() * 0.6)}" stroke-width="${(2 + r() * 2.4).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
      if (i % 4 === 0) near += `<ellipse cx="${(x + lean).toFixed(1)}" cy="${(b - h).toFixed(1)}" rx="2.6" ry="6" fill="#e6cf7a" transform="rotate(${(lean).toFixed(0)} ${(x + lean).toFixed(1)} ${(b - h).toFixed(1)})"/>`;
    }
    for (let i = 0; i < 16; i++) near += `<circle cx="${(r() * WD).toFixed(1)}" cy="${(140 + r() * 80).toFixed(1)}" r="${(3 + r() * 3).toFixed(1)}" fill="${['#d9452f', '#5b7fd1', '#fbf6ea', '#e0553a'][i % 4]}"/>`;
    top = `<rect width="${WD}" height="${HT}" fill="#ffe9a0" opacity=".12"/>`;
  } else if (locationId === 'deep_forest') {
    // dim and green: trunks of every width running out of the top of the frame, a fern floor, light slanting in
    sky1 = camMix(pal.sky, '#3c5a46', 0.72); sky2 = camMix(green, '#1f2f22', 0.6); glow = '#f4f0b4';
    far += `<rect width="${WD}" height="${HT}" fill="${camMix(green, '#24352a', 0.55)}"/>`;
    for (let i = 0; i < 14; i++) { const x = i * 30 + r() * 14, w = 6 + r() * 12; far += `<rect x="${x.toFixed(1)}" y="-10" width="${w.toFixed(1)}" height="230" fill="${camMix('#3a3a30', sky1, 0.35 + r() * 0.3)}"/>`; }
    for (let i = 0; i < 10; i++) far += `<ellipse cx="${r() * WD}" cy="${10 + r() * 50}" rx="${50 + r() * 40}" ry="${24 + r() * 16}" fill="${camMix(green, '#1f3020', 0.35 + r() * 0.2)}"/>`;
    // nearer trunks: wide, dark, with moss up their feet
    for (const [x, w] of [[-10, 46], [96, 26], [262, 34], [352, 58]]) {
      const bark = camMix('#3e3226', green, 0.12 + r() * 0.1);
      mid += `<rect x="${x}" y="-10" width="${w}" height="250" fill="${bark}"/><rect x="${x + w * 0.65}" y="-10" width="${w * 0.2}" height="250" fill="${camMix(bark, '#c9d9a0', 0.18)}"/>`;
      mid += `<ellipse cx="${x + w / 2}" cy="218" rx="${w * 0.75}" ry="26" fill="${camMix('#6f8f4a', green, 0.4)}"/>`;
    }
    mid += `<rect x="0" y="206" width="${WD}" height="100" fill="${camMix(green, '#2e4426', 0.45)}"/>`;
    for (let i = 0; i < 12; i++) mid += `<ellipse cx="${r() * WD}" cy="${200 + r() * 30}" rx="${22 + r() * 30}" ry="${10 + r() * 10}" fill="${camMix('#6f8f4a', '#34502c', r())}"/>`;
    // ferns on the floor behind the setup
    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 44 + r() * 16, y = 214 + r() * 10, sc = 0.9 + r() * 0.6, col = camMix('#6f9a4a', green, r() * 0.5);
      for (let k = -2; k <= 2; k++) near += `<path d="M${x.toFixed(0)} ${y.toFixed(0)} q${(k * 10 * sc).toFixed(1)} ${(-30 * sc).toFixed(1)} ${(k * 26 * sc).toFixed(1)} ${(-34 * sc + Math.abs(k) * 10).toFixed(1)}" stroke="${col}" stroke-width="${(5 * sc).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
    }
    // shafts of light slanting down from the canopy, and motes in them
    for (const [x, w, o] of [[120, 34, 0.2], [200, 22, 0.14], [300, 40, 0.18]]) top += `<path d="M${x} -10 L${x + w} -10 L${x + w - 90} 310 L${x - 120} 310 Z" fill="#fff8cc" opacity="${o}"/>`;
    for (let i = 0; i < 14; i++) top += `<circle cx="${(60 + r() * 260).toFixed(0)}" cy="${(20 + r() * 200).toFixed(0)}" r="${(0.8 + r() * 1.4).toFixed(1)}" fill="#fffbe0" opacity="${(0.4 + r() * 0.4).toFixed(2)}"/>`;
  } else {
    // the Back Garden looks like a garden of home: each home region has its own (camGardenScene)
    ({ sky1, sky2, far, mid, near } = camGardenScene(regionId, pal, r, { far, mid, near }));
  }
  let bokeh = '';
  const nb = locationId === 'deep_forest' ? 10 : 16;
  for (let i = 0; i < nb; i++) { const rr = 5 + r() * 12; bokeh += `<circle cx="${(r() * WD).toFixed(0)}" cy="${(r() * 190).toFixed(0)}" r="${rr.toFixed(1)}" fill="${timeOfDay === 'night' ? '#ffe7a8' : glow}" opacity="${(0.1 + r() * 0.22).toFixed(2)}"/>`; }
  const tint = CAM_TOD[timeOfDay] ? `<rect width="${WD}" height="${HT}" fill="${CAM_TOD[timeOfDay][0]}" opacity="${CAM_TOD[timeOfDay][1]}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WD} ${HT}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">`
    + `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient>${placeDefs(id)}${extraDefs}</defs>`
    + `<rect width="${WD}" height="${HT}" fill="url(#${id}s)"/><g filter="url(#${id}f)">${far}</g><g filter="url(#${id}m)">${mid}</g><g filter="url(#${id}n)" opacity=".92">${near}</g>`
    + `<g filter="url(#${id}m)">${top}</g>${bokeh}${tint}</svg>`;
  if (placeCache.size > 40) placeCache.clear();
  placeCache.set(key, svg);
  return svg;
}
// The Back Garden, per home region: the garden of the porch the player chose, so an English cottage garden does not
// look like an Eastern US backyard. Blurred far / mid / near shapes like the other places (400x300).
function camGardenScene(regionId, pal, r, { far = '', mid = '', near = '' } = {}) {
  const WD = 400, green = pal.ground;
  let sky1, sky2;
  const spire = (x, base, h, col) => { let o = `<rect x="${x - 2}" y="${base - h}" width="4" height="${h}" fill="${camMix(green, '#3d5a32', 0.3)}"/>`; for (let k = 0; k < 6; k++) o += `<circle cx="${x + (k % 2 ? 5 : -5)}" cy="${base - h + 8 + k * h / 7}" r="${9 - k * 0.6}" fill="${col}"/>`; return o; };
  const dots = (n, y0, dy, cols) => { let o = ''; for (let i = 0; i < n; i++) o += `<circle cx="${(r() * WD).toFixed(0)}" cy="${(y0 + r() * dy).toFixed(0)}" r="${(3 + r() * 3).toFixed(1)}" fill="${cols[i % cols.length]}"/>`; return o; };
  if (regionId === 'english_hedgerow') {
    // a cottage garden: soft grey sky, a dry-stone wall with ivy and a hawthorn hedge on top, a green potting-shed door, foxgloves and roses
    sky1 = camMix(pal.sky, '#ffffff', 0.35); sky2 = pal.sky;
    for (let i = 0; i < 9; i++) far += `<ellipse cx="${i * 50 + r() * 20}" cy="${60 + r() * 20}" rx="${36 + r() * 20}" ry="${30 + r() * 14}" fill="${camMix(green, sky2, 0.3 + r() * 0.2)}"/>`;
    far += `<rect x="0" y="112" width="${WD}" height="200" fill="${camMix(green, '#eef0dc', 0.3)}"/>`;
    for (let i = 0; i < 12; i++) mid += `<ellipse cx="${i * 36 + r() * 10}" cy="${92 + r() * 8}" rx="${24 + r() * 8}" ry="${20 + r() * 6}" fill="${camMix(green, '#2f4a2a', 0.3 + r() * 0.2)}"/>`;
    for (let i = 0; i < 14; i++) mid += `<circle cx="${(r() * 300).toFixed(0)}" cy="${(80 + r() * 24).toFixed(0)}" r="2.2" fill="#fbf6ea"/>`;
    const stone = camMix('#b8ad94', '#e9e2cf', 0.25);
    mid += `<rect x="-10" y="104" width="300" height="66" fill="${camMix(stone, '#6b6250', 0.25)}"/>`;
    for (let row = 0; row < 5; row++) for (let x = -14 + (row % 2) * 14; x < 290; x += 26 + r() * 6) mid += `<ellipse cx="${x.toFixed(0)}" cy="${110 + row * 13}" rx="${(11 + r() * 3).toFixed(1)}" ry="5.6" fill="${camMix(stone, '#8a7f68', r() * 0.35)}"/>`;
    for (let i = 0; i < 18; i++) mid += `<ellipse cx="${(20 + r() * 120).toFixed(0)}" cy="${(104 + r() * 50).toFixed(0)}" rx="5" ry="3.4" fill="${camMix(green, '#2f4a2a', 0.45)}"/>`;
    // the potting shed: weathered green door, a small-paned window
    const paint = camMix('#6f8f7a', '#e9efe2', 0.25);
    mid += `<path d="M286 160 L286 60 L404 60 L404 160 Z" fill="#cfc2a6"/><path d="M276 66 L345 24 L414 66 Z" fill="#7a6a5a"/><rect x="300" y="84" width="34" height="76" fill="${paint}"/><rect x="348" y="82" width="40" height="34" fill="#fbf3dc"/><rect x="352" y="86" width="32" height="26" fill="#9fb9c4"/><path d="M368 86 V112 M352 99 H384" stroke="#fbf3dc" stroke-width="2.4"/>`;
    mid += `<rect x="-10" y="172" width="${WD + 20}" height="140" fill="${camMix(green, '#a9c47e', 0.3)}"/>`;
    for (const [x, c] of [[30, '#b36aa8'], [72, '#d99ac8'], [236, '#b36aa8']]) near += spire(x, 178, 96, c);
    for (const [x, y] of [[150, 154], [196, 160], [270, 150]]) { near += `<ellipse cx="${x}" cy="${y}" rx="26" ry="18" fill="${camMix(green, '#2f4a2a', 0.25)}"/>`; for (let k = 0; k < 4; k++) near += `<circle cx="${x - 14 + k * 9}" cy="${y - 8 + (k % 2) * 8}" r="5.5" fill="#f0a7b3"/>`; }
    near += dots(14, 160, 26, ['#fbf6ea', '#b69ad6', '#f2c14e']);
    return { sky1, sky2, far, mid, near };
  }
  if (regionId === 'pacific_coast') {
    // a coastal garden: misty sky, dark firs, a tall cedar-plank fence, a rhododendron in bloom, sword ferns
    sky1 = camMix(pal.sky, '#ffffff', 0.4); sky2 = pal.sky;
    for (let i = 0; i < 8; i++) { const x = i * 56 + r() * 20, h = 90 + r() * 50; far += `<path d="M${x - 26} 140 L${x} ${140 - h} L${x + 26} 140 Z" fill="${camMix('#2f4a40', sky2, 0.3 + r() * 0.2)}"/>`; }
    far += `<rect x="0" y="130" width="${WD}" height="180" fill="${camMix(green, '#e4ecdc', 0.3)}"/>`;
    const cedar = '#9a5f45';
    for (let x = -6; x < WD; x += 20) mid += `<rect x="${x}" y="70" width="19" height="104" fill="${camMix(cedar, '#e8d2c0', 0.15 + r() * 0.15)}"/>`;
    mid += `<rect x="-10" y="64" width="${WD + 20}" height="9" fill="${camMix(cedar, '#3b2a22', 0.3)}"/>`;
    for (const [x, y] of [[300, 138], [350, 128]]) { mid += `<ellipse cx="${x}" cy="${y}" rx="52" ry="40" fill="${camMix(green, '#1f3a2a', 0.35)}"/>`; for (let k = 0; k < 7; k++) mid += `<circle cx="${(x - 40 + r() * 80).toFixed(0)}" cy="${(y - 30 + r() * 46).toFixed(0)}" r="${(8 + r() * 4).toFixed(1)}" fill="#c8508a"/>`; }
    mid += `<rect x="-10" y="174" width="${WD + 20}" height="140" fill="${camMix(green, '#9fbf8a', 0.25)}"/>`;
    for (const x of [30, 120, 220]) for (let k = -3; k <= 3; k++) near += `<path d="M${x} 186 q${k * 8} -40 ${k * 20} -${66 - Math.abs(k) * 10}" stroke="${camMix('#3f6a4a', green, 0.3)}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    near += dots(10, 168, 20, ['#fbf6ea', '#e2903a']);
    return { sky1, sky2, far, mid, near };
  }
  if (regionId === 'desert_canyon') {
    // a desert courtyard: hot pale sky, red mesas, an adobe wall with a turquoise gate, a saguaro, prickly pear and agave
    sky1 = camMix(pal.sky, '#fff6e4', 0.4); sky2 = pal.sky;
    far += `<path d="M-10 120 L-10 70 L60 70 L80 92 L170 92 L180 60 L260 60 L280 96 L410 96 L410 120 Z" fill="${camMix('#c0603c', sky2, 0.35)}"/>`;
    far += `<rect x="0" y="118" width="${WD}" height="190" fill="${camMix('#e2c08a', '#f6e6c4', 0.3)}"/>`;
    mid += `<g><rect x="196" y="34" width="22" height="130" rx="11" fill="${camMix('#5f9163', sky2, 0.15)}"/><path d="M196 96 q-26 0 -26 -26 v-20" stroke="${camMix('#5f9163', sky2, 0.15)}" stroke-width="16" fill="none" stroke-linecap="round"/></g>`;
    const adobe = '#d9a978';
    mid += `<path d="M-10 172 L-10 96 Q60 88 130 96 Q200 90 270 98 L270 172 Z" fill="${camMix(adobe, '#f2dcc0', 0.2)}"/><rect x="270" y="102" width="70" height="70" fill="${camMix(pal.accent, '#e6f0ec', 0.2)}"/>`;
    for (let x = 276; x < 340; x += 10) mid += `<path d="M${x} 106 V170" stroke="${camMix(pal.accent, '#1f4a48', 0.3)}" stroke-width="2"/>`;
    mid += `<path d="M340 172 L340 100 Q380 94 410 100 L410 172 Z" fill="${camMix(adobe, '#f2dcc0', 0.15)}"/>`;
    mid += `<rect x="-10" y="172" width="${WD + 20}" height="140" fill="${camMix('#d8b47c', green, 0.25)}"/>`;
    for (const [x, y] of [[40, 166], [190, 160]]) for (const [dx, dy, a] of [[0, 0, 0], [-14, -18, -30], [14, -20, 28], [0, -36, 6]]) near += `<ellipse cx="${x + dx}" cy="${y + dy}" rx="11" ry="15" fill="${camMix('#6f9a5a', green, 0.2)}" transform="rotate(${a} ${x + dx} ${y + dy})"/>`;
    near += `<circle cx="40" cy="128" r="4" fill="#f2c14e"/><circle cx="190" cy="122" r="4" fill="#e85a8a"/>`;
    for (const x of [110, 290]) for (let k = -3; k <= 3; k++) near += `<path d="M${x} 178 L${x + k * 14} ${152 - (3 - Math.abs(k)) * 9}" stroke="${camMix('#7fa08a', green, 0.2)}" stroke-width="7" stroke-linecap="round"/>`;
    near += dots(8, 162, 20, ['#f2c14e', '#e0a526']);
    return { sky1, sky2, far, mid, near };
  }
  if (regionId === 'rainforest_lodge') {
    // a lodge garden: humid green, big canopy trees, the lodge veranda on stilts with a palm-thatch roof, a bamboo fence, heliconias
    sky1 = camMix(pal.sky, '#ffffff', 0.25); sky2 = camMix(pal.sky, green, 0.25);
    for (let i = 0; i < 9; i++) far += `<ellipse cx="${i * 50 + r() * 20}" cy="${50 + r() * 40}" rx="${44 + r() * 26}" ry="${36 + r() * 20}" fill="${camMix(green, sky2, 0.15 + r() * 0.25)}"/>`;
    far += `<rect x="0" y="120" width="${WD}" height="190" fill="${camMix(green, '#cfe6c8', 0.3)}"/>`;
    mid += `<path d="M250 70 L410 70 L410 128 L250 128 Z" fill="#b5895c"/><path d="M232 76 L320 26 L420 76 Z" fill="#c9a86a"/>`;
    for (let x = 236; x < 410; x += 8) mid += `<path d="M${x} 74 l6 10" stroke="#9c7f4a" stroke-width="2"/>`;
    mid += `<rect x="262" y="84" width="60" height="30" fill="#5a4030"/><rect x="262" y="128" width="8" height="50" fill="#7a5a3c"/><rect x="390" y="128" width="8" height="50" fill="#7a5a3c"/>`;
    for (let x = -6; x < 240; x += 13) mid += `<rect x="${x}" y="${104 + (x % 3) * 2}" width="11" height="70" rx="5" fill="${camMix('#c9b46a', '#8a9a4a', r() * 0.4)}"/>`;
    mid += `<rect x="-10" y="118" width="250" height="4" fill="#7a6a3a"/><rect x="-10" y="150" width="250" height="4" fill="#7a6a3a"/>`;
    mid += `<rect x="-10" y="172" width="${WD + 20}" height="140" fill="${camMix(green, '#7fb07a', 0.3)}"/>`;
    for (const [x, a] of [[24, -30], [60, 20], [180, -10], [350, 26]]) near += `<ellipse cx="${x}" cy="130" rx="16" ry="54" fill="${camMix('#3f8a4a', green, 0.2)}" transform="rotate(${a} ${x} 170)"/>`;
    for (const x of [110, 220, 300]) for (let k = 0; k < 5; k++) near += `<path d="M${x + (k % 2 ? 6 : -6)} ${100 + k * 14} l${k % 2 ? 12 : -12} -6 l0 10 Z" fill="${k % 2 ? '#f2c14e' : '#e0453a'}"/>`;
    near += dots(10, 160, 24, ['#ef5d8a', '#f2c14e', '#fbf6ea']);
    return { sky1, sky2, far, mid, near };
  }
  if (regionId === 'outback_station') {
    // a station garden: big warm sky, pale-trunked gum trees, the homestead's verandah, a post-and-rail fence, red earth, wattle and grevillea
    sky1 = camMix(pal.sky, '#fff4e4', 0.35); sky2 = camMix(pal.sky, '#bfd9e6', 0.35);
    for (const [x, h] of [[40, 120], [150, 100], [230, 130]]) { far += `<path d="M${x} 150 q-4 -${h / 2} 4 -${h}" stroke="#efe6dc" stroke-width="10" fill="none"/>`; for (let k = 0; k < 4; k++) far += `<ellipse cx="${x - 26 + r() * 52}" cy="${150 - h + r() * 30}" rx="${26 + r() * 12}" ry="${14 + r() * 8}" fill="${camMix('#8fa38a', sky2, 0.3)}"/>`; }
    far += `<rect x="0" y="140" width="${WD}" height="170" fill="${camMix('#c9875a', '#f0d7b8', 0.4)}"/>`;
    mid += `<path d="M262 160 L262 74 L410 74 L410 160 Z" fill="#f2e8d2"/>`;
    for (let y = 80; y < 160; y += 8) mid += `<path d="M262 ${y} H410" stroke="#d8cbb0" stroke-width="1.6"/>`;
    mid += `<path d="M240 78 L410 56 L410 82 L240 92 Z" fill="${camMix('#5f8a6a', '#e6efe6', 0.15)}"/><rect x="250" y="90" width="5" height="70" fill="#a98a6a"/><rect x="330" y="88" width="5" height="72" fill="#a98a6a"/><rect x="296" y="100" width="26" height="30" fill="#9fb9c4"/>`;
    for (const x of [10, 90, 170]) mid += `<rect x="${x}" y="122" width="8" height="52" fill="#8a6a4a"/>`;
    mid += `<rect x="-10" y="128" width="250" height="6" fill="#9a7a5a"/><rect x="-10" y="148" width="250" height="6" fill="#9a7a5a"/>`;
    mid += `<rect x="-10" y="172" width="${WD + 20}" height="140" fill="${camMix('#b8774a', green, 0.3)}"/>`;
    for (const [x, y] of [[50, 160], [210, 156]]) { near += `<ellipse cx="${x}" cy="${y}" rx="34" ry="24" fill="${camMix('#7d9a5a', green, 0.25)}"/>`; for (let k = 0; k < 14; k++) near += `<circle cx="${(x - 28 + r() * 56).toFixed(0)}" cy="${(y - 18 + r() * 30).toFixed(0)}" r="4" fill="#f2c94e"/>`; }
    for (let k = 0; k < 5; k++) near += `<path d="M${130 + k * 6} 170 q-10 -20 ${-4 + k * 3} -34" stroke="#d6453a" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
    near += dots(8, 166, 20, ['#f2c94e', '#e77f9c']);
    return { sky1, sky2, far, mid, near };
  }
  // the Eastern backyard (and any other home): blue sky, the neighbours' trees, a board fence, the painted shed with its window, a flower border
  sky1 = camMix(pal.sky, '#ffffff', 0.3); sky2 = pal.sky;
  for (let i = 0; i < 8; i++) far += `<ellipse cx="${i * 58 + r() * 20}" cy="${54 + r() * 24}" rx="${40 + r() * 22}" ry="${34 + r() * 16}" fill="${camMix(green, sky2, 0.25 + r() * 0.25)}"/>`;
  far += `<rect x="0" y="110" width="${WD}" height="200" fill="${camMix(green, '#f4f0d8', 0.3)}"/>`;
  // the shed: painted boards, a shingle roof, a four-pane window with a curtain, a pot on the sill
  const paint = camMix(pal.accent, '#f2e8d6', 0.5), paintD = camMix(paint, '#4a3a30', 0.25);
  mid += `<path d="M250 150 L250 52 L392 52 L392 150 Z" fill="${paint}"/>`;
  for (let x = 258; x < 392; x += 12) mid += `<path d="M${x} 56 V150" stroke="${paintD}" stroke-width="2" opacity=".6"/>`;
  mid += `<path d="M238 58 L321 10 L404 58 L404 66 L238 66 Z" fill="${camMix('#5a4636', pal.accent, 0.2)}"/>`;
  mid += `<rect x="286" y="76" width="48" height="40" fill="#fbf3dc"/><rect x="290" y="80" width="40" height="32" fill="#8fb4c8"/><path d="M310 80 V112 M290 96 H330" stroke="#fbf3dc" stroke-width="3"/>`
    + `<path d="M290 80 Q298 96 292 112 L290 112 Z" fill="#f4d7c8"/><rect x="282" y="116" width="56" height="5" fill="${paintD}"/><path d="M300 116 l3 -9 h10 l3 9 Z" fill="#c26a43"/><circle cx="308" cy="104" r="6" fill="#7aa35a"/>`;
  // the fence: wide boards, a rail, the gaps glowing
  const fence = camMix('#b9946a', '#efe2c8', 0.35), fenceD = camMix(fence, '#5a4636', 0.25);
  for (let x = -8; x < 250; x += 26) mid += `<path d="M${x} 168 L${x} ${86 + (x % 3)} L${x + 11} ${80 + (x % 4)} L${x + 22} ${86 + (x % 3)} L${x + 22} 168 Z" fill="${fence}"/><path d="M${x + 19} 168 V88" stroke="${fenceD}" stroke-width="3" opacity=".5"/>`;
  mid += `<rect x="-10" y="104" width="262" height="7" fill="${fenceD}" opacity=".7"/><rect x="-10" y="144" width="262" height="7" fill="${fenceD}" opacity=".7"/>`;
  // the border in front of the fence and shed: shrubs, hollyhock spires, daisies and tulips
  for (let i = 0; i < 9; i++) mid += `<ellipse cx="${r() * WD}" cy="${160 + r() * 16}" rx="${26 + r() * 22}" ry="${18 + r() * 10}" fill="${camMix(green, '#2f4a2a', 0.15 + r() * 0.25)}"/>`;
  mid += `<rect x="0" y="176" width="${WD}" height="130" fill="${camMix(green, '#a9c47e', 0.3)}"/>`;
  for (const [x, c] of [[34, '#e99ab0'], [176, '#f4e3c2'], [228, '#d9748f']]) {
    near += `<rect x="${x - 2}" y="80" width="4" height="96" fill="${camMix(green, '#3d5a32', 0.3)}"/>`;
    for (let k = 0; k < 6; k++) near += `<circle cx="${x + (k % 2 ? 6 : -6)}" cy="${88 + k * 15}" r="${10 - k * 0.7}" fill="${c}"/>`;
  }
  for (let i = 0; i < 22; i++) near += `<circle cx="${(r() * WD).toFixed(0)}" cy="${(150 + r() * 34).toFixed(0)}" r="${(3 + r() * 3).toFixed(1)}" fill="${['#fbf6ea', '#f2c14e', '#e0553a', '#eba59c', '#b69ad6'][i % 5]}"/>`;
  return { sky1, sky2, far, mid, near };
}
const frontCache = new Map();
export function camPlaceFrontSVG(locationId = 'backyard', { regionId = 'eastern_backyard', timeOfDay = 'day' } = {}) {
  const key = `${locationId}|${regionId}|${timeOfDay}`;
  if (frontCache.has(key)) return frontCache.get(key);
  const pal = CAM_PAL[regionId] || CAM_PAL.eastern_backyard, green = pal.ground;
  const r = camRnd('front' + key), id = 'cf' + (++UID);
  let o = '';
  if (locationId === 'woodland_edge') {
    // tall grass blades and a seed head leaning in from the bottom corners
    for (const [x0, dir] of [[-6, 1], [406, -1]]) for (let i = 0; i < 5; i++) {
      const x = x0 + dir * r() * 40, h = 70 + r() * 70, lean = dir * (10 + r() * 30);
      o += `<path d="M${x.toFixed(0)} 306 q${(lean * 0.3).toFixed(0)} ${(-h * 0.6).toFixed(0)} ${lean.toFixed(0)} ${(-h).toFixed(0)}" stroke="${camMix('#b9a24a', green, r() * 0.5)}" stroke-width="${(4 + r() * 3).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
    }
    o += `<ellipse cx="34" cy="186" rx="4" ry="11" fill="#d9c068" transform="rotate(14 34 186)"/>`;
  } else if (locationId === 'deep_forest') {
    // fern fronds reaching in from the corners, dark and close
    for (const [x0, y0, dir] of [[-10, 310, 1], [410, 310, -1]]) for (let k = 0; k < 3; k++) {
      const len = 90 + k * 24, ang = (-60 + k * 18) * Math.PI / 180, ex = x0 + dir * Math.cos(ang) * -len * -1, ey = y0 + Math.sin(ang) * len;
      const col = camMix('#3f6a34', green, 0.3 + r() * 0.2);
      o += `<path d="M${x0} ${y0} Q${((x0 + ex) / 2).toFixed(0)} ${(y0 - len * 0.7).toFixed(0)} ${ex.toFixed(0)} ${ey.toFixed(0)}" stroke="${col}" stroke-width="4" fill="none"/>`;
      for (let j = 1; j < 9; j++) { const t = j / 9, px = x0 + (ex - x0) * t, py = y0 + (ey - y0) * t - Math.sin(t * Math.PI) * len * 0.25; o += `<ellipse cx="${px.toFixed(0)}" cy="${py.toFixed(0)}" rx="${(10 - j * 0.7).toFixed(1)}" ry="3.6" fill="${col}" transform="rotate(${(dir * (40 - k * 15)).toFixed(0)} ${px.toFixed(0)} ${py.toFixed(0)})"/>`; }
    }
  } else {
    // a few daisies and a tulip right by the lens, soft
    // the flowers by the lens are the home garden's own: daisies, cosmos, brittlebush, ox-eyes, hibiscus pinks, paper daisies
    const LENS = { eastern_backyard: ['#fbf6ea', '#fbf6ea', '#f2c14e'], pacific_coast: ['#f4b6c8', '#fbf6ea', '#e2903a'], desert_canyon: ['#f2c14e', '#f2c14e', '#e0a526'],
      english_hedgerow: ['#fbf6ea', '#c9a6e0', '#fbf6ea'], rainforest_lodge: ['#ef5d8a', '#f6a0c0', '#f2c14e'], outback_station: ['#f2c94e', '#f6d8e0', '#fbf6ea'] }[regionId] || ['#fbf6ea', '#fbf6ea', '#f2c14e'];
    for (const [x, y, c] of [[14, 250, LENS[0]], [40, 272, LENS[1]], [384, 258, LENS[2]], [360, 282, LENS[1]]]) {
      o += `<path d="M${x} 310 Q${x - 4} ${y + 30} ${x} ${y}" stroke="${camMix(green, '#3d5a32', 0.2)}" stroke-width="3" fill="none"/>`;
      for (let a = 0; a < 8; a++) o += `<ellipse cx="${x}" cy="${y - 8}" rx="3.4" ry="8" fill="${c}" transform="rotate(${a * 45} ${x} ${y})"/>`;
      o += `<circle cx="${x}" cy="${y}" r="4.2" fill="#e0a526"/>`;
    }
  }
  const op = timeOfDay === 'night' ? 0.55 : 0.9;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style="overflow:visible">`
    + `<defs><filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs><g filter="url(#${id})" opacity="${op}">${o}</g></svg>`;
  if (frontCache.size > 40) frontCache.clear();
  frontCache.set(key, svg);
  return svg;
}
/** How the light falls on the setup at a place: a CSS filter for the two setup layers and an overlay gradient. */
export function camPlaceLight(locationId = 'backyard', timeOfDay = 'day') {
  const night = timeOfDay === 'night';
  if (locationId === 'deep_forest') return {
    filter: `brightness(${night ? 0.8 : 0.9}) saturate(.92) hue-rotate(-4deg)`,
    overlay: 'linear-gradient(112deg, rgba(255,248,200,0) 30%, rgba(255,248,200,.22) 42%, rgba(255,248,200,0) 54%), radial-gradient(ellipse at 50% 50%, rgba(20,40,24,0) 55%, rgba(16,32,20,.38) 100%)',
  };
  if (locationId === 'woodland_edge') return {
    filter: `brightness(${night ? 0.9 : 1.04}) saturate(1.06)`,
    overlay: 'radial-gradient(ellipse at 85% 0%, rgba(255,226,150,.32), rgba(255,226,150,0) 60%), linear-gradient(rgba(255,236,180,.08), rgba(255,236,180,.08))',
  };
  return { filter: 'none', overlay: 'radial-gradient(ellipse at 30% 0%, rgba(255,252,236,.14), rgba(255,252,236,0) 60%)' };
}

// ───────────────────────── other porch views ─────────────────────────
// Each region's two extra views (js/data/views.js) are drawn by js/art/views/<region>.js. Each of those files exports
// a function that takes the paper kit's helpers (below) and returns, per view id:
//   { R: { hz, sky, skyMix, clouds, sunX, sunY, dawnX, duskX },   the sky and horizon, as in REGION
//     scene(k, R),                                               draws everything between the sky and the porch
//     seasons: { winter: recipe, ... },                          same recipe shape as SEASON_ART (see above); a recipe
//                                                                takes the region's sky tint and light stain for that
//                                                                season unless it sets its own (or says inherit: false);
//                                                                its palette grade (map, rules) is always its own
//     fx: { season: { kind, n, cols } | null } }                 falling things; a season left out uses the region's
// The porch itself (railing, eave, what grows beside it) stays the region's, with the region's seasons.
const VIEW_ART = {};
const VIEW_SEASON_CACHE = new Map();
function viewSeasonArt(sid, season) {
  const key = sid + '|' + season;
  if (VIEW_SEASON_CACHE.has(key)) return VIEW_SEASON_CACHE.get(key);
  const V = VIEW_ART[sid], own = V?.seasons?.[season];
  let r = null;
  if (own) {
    const base = own.inherit === false ? {} : SEASON_ART[V.region]?.[season] || {};
    r = { sky: base.sky, skyTop: base.skyTop, stain: base.stain, ...own };
  }
  VIEW_SEASON_CACHE.set(key, r);
  return r;
}
/** The view ids that have their own art (each region's classic view is the region's id and is not listed). */
export const SCENERY_VIEWS = [];
const VIEW_KIT = {
  W, H, RAIL_Y, FLOOR_Y, BEAM_Y, POST_X, FEEDER_HOOK, mix, rngFrom, bumps, star,
  fir, saguaro, tuft, tuftTall, windowGlow, fireflies, rock, leafCut, frond, roundTree, hydrangea, stalkFlower,
  part, at, snowCol, along, snowOn, capPeaks, bareTree, snowFir, breaker, litter, crown, flowerSpike, daisy, blackberries,
};
for (const [region, make] of VIEW_ART_MODULES) {
  for (const [id, V] of Object.entries(make(VIEW_KIT))) {
    if (!V || typeof V.scene !== 'function' || !V.R) throw new Error(`porch view ${id}: needs R and scene`);
    VIEW_ART[id] = { ...V, region };
    SCENERY_VIEWS.push(id);
  }
}
