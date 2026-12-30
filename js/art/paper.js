// The small helpers every art module draws with: rounding, seeded random streams, colours and smooth paths.
// No imports here, so any art module can use it without an import cycle. Colours repeat constantly, so the
// colour helpers remember their answers.

// f(n): a number to one decimal place, as text. Almost every coordinate falls in this range, so its text is kept.
const TENTHS = new Array(12000).fill(undefined), LOW = 2000;
export function f(n) {
  const v = Math.round(n * 10), i = v + LOW;
  if (i >= 0 && i < TENTHS.length) return TENTHS[i] ?? (TENTHS[i] = String(v / 10));
  return String(v / 10);
}

// ───────────────────────── seeded random streams ─────────────────────────
const stream = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function rngFrom(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return stream(h >>> 0);
}
/** the same kind of stream from another hash (the feeder cam's places and the fireworks were drawn with it) */
export function rngFnv(seed) {
  let a = 2166136261 >>> 0;
  for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
  return stream(a);
}

// ───────────────────────── colour ─────────────────────────
const RGB = new Map();
/** '#rgb' or '#rrggbb' -> [r, g, b]. The array is shared: read it, never change it. */
export function hex2rgb(h) {
  let v = RGB.get(h);
  if (v) return v;
  let s = h.replace('#', '');
  if (s.length === 3) s = [...s].map((x) => x + x).join('');
  const n = parseInt(s, 16);
  RGB.set(h, v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
  return v;
}
const hex = (n) => Math.round(n).toString(16).padStart(2, '0');
const blend = ([r, g, b], [x, y, z], t) => '#' + hex(r + (x - r) * t) + hex(g + (y - g) * t) + hex(b + (z - b) * t);
export const mix = (a, b, t) => blend(hex2rgb(a), hex2rgb(b), t);
const INK_BROWN = [42, 31, 26], PAPER_WHITE = [255, 252, 244];
/** lighter (a > 0) or darker (a < 0), towards paper white or ink brown */
export const shade = (h, a) => blend(hex2rgb(h), a < 0 ? INK_BROWN : PAPER_WHITE, Math.abs(a));
export function lum(h) { const [r, g, b] = hex2rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
const EDGES = [new Map(), new Map()];
/** the cut-edge colour of a piece of paper; small sprites (lod 1) get a stronger one */
export function edgeOf(fill, lod) {
  const known = EDGES[lod ? 1 : 0];
  let c = known.get(fill);
  if (!c) known.set(fill, c = lum(fill) < 0.27 ? shade(fill, lod ? 0.42 : 0.22) : shade(fill, lod ? -0.4 : -0.3));
  return c;
}
/** hue (degrees), saturation and lightness of a hex colour, and back */
export function hsl(h) {
  const [r, g, b] = hex2rgb(h).map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh * 60, s, l];
}
export function fromHsl(hh, s, l) {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const ch = (t) => { t = (t + 360) % 360 / 360; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 0.5) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
  return '#' + [ch(hh + 120), ch(hh), ch(hh - 120)].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('');
}

// ───────────────────────── shapes ─────────────────────────
/** (x, y) turned by deg degrees */
export function rot(x, y, deg) { const a = deg * (Math.PI / 180), c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
/** a smooth closed or open path through points; a point [x, y, 1] is a sharp (scissor-cut) corner */
export function pathD(pts, closed = true) {
  const n = pts.length, last = n - 1, segs = closed ? n : last;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < segs; i++) {
    const p0 = pts[i ? i - 1 : closed ? last : 0], p1 = pts[i];
    const p2 = pts[i < last ? i + 1 : closed ? 0 : last], p3 = pts[i + 2 < n ? i + 2 : closed ? (i + 2) % n : last];
    const ax = p1[2] ? p1[0] : p1[0] + (p2[0] - p0[0]) / 6, ay = p1[2] ? p1[1] : p1[1] + (p2[1] - p0[1]) / 6;
    const bx = p2[2] ? p2[0] : p2[0] - (p3[0] - p1[0]) / 6, by = p2[2] ? p2[1] : p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${f(ax)} ${f(ay)} ${f(bx)} ${f(by)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

/** a round dot, and a teardrop streak hanging from (x, y) */
export const dot = (x, y, r, col, op) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}"${op ? ` opacity="${op}"` : ''}/>`;
export const streak = (x, y, len, w, col, lean = 0) => `<path d="M${f(x)} ${f(y)}C${f(x + w)} ${f(y + len * 0.3)} ${f(x + w * 0.7 + lean)} ${f(y + len * 0.8)} ${f(x + lean)} ${f(y + len)}C${f(x - w * 0.7 + lean)} ${f(y + len * 0.8)} ${f(x - w)} ${f(y + len * 0.3)} ${f(x)} ${f(y)}Z" fill="${col}"/>`;

// ───────────────────────── drawings asked for again ─────────────────────────
// The screens redraw whole pages, so the same bird or toy is wanted over and over. Every copy on a page needs ids of its
// own, so a finished drawing is kept cut apart at its ids and put back together round the next one.
const ID_MARK = '\u0001';
/** remember(limit) -> (key, uid, draw): the drawing for key with uid in its ids; draw(uid) makes it the first time only */
export function remember(limit) {
  const kept = new Map();
  return (key, uid, draw) => {
    let parts = kept.get(key);
    if (!parts) {
      parts = draw(ID_MARK).split(ID_MARK);
      if (kept.size >= limit) kept.delete(kept.keys().next().value); // the oldest makes room
      kept.set(key, parts);
    }
    return parts.join(uid);
  };
}

// ───────────────────────── little objects (keepsakes and souvenirs, 64x64) ─────────────────────────
/** the attributes of an outlined piece, and of a plain line */
export const outlined = (fill, st, w = 1.3) => `fill="${fill}" stroke="${st}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const lined = (st, w = 1.2) => `fill="none" stroke="${st}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
export const shine = (d, w = 1.6, op = 0.7) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`;
