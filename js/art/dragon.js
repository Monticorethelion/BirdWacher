// Porchlight Birds — the paper dragon, for the Lunar New Year fly-by over the porch (js/data/holidays.js says when).
// A cut-paper dragon like a festival kite: a red head with a gold mane, whiskers and a pearl held ahead of it, and a long
// body of red and gold scalloped segments in a gentle wave, ending in a fringed tail. Heading right (flip:true heads
// left). Drawn far off in the sky, behind the porch frame, like the birds and Santa's sleigh.
//   dragonSVG({ flip = false, phase = 0 }) -> SVG string, viewBox -10 -34 264 96, width/height 100%
//   phase shifts the body's wave, so two passes don't look alike

const f = (n) => String(Math.round(n * 10) / 10);
const RED = '#c4302a', RED_D = '#8a1f1c', RED_L = '#de5a40', GOLD = '#d9a93a', GOLD_D = '#9a7420', CREAM = '#f6ead0';

function segment(x, y, r, i) {
  // one body segment: a red disc with a gold belly scallop and a row of gold scales along the back
  let s = `<ellipse cx="${f(x + 0.8)}" cy="${f(y + 1.4)}" rx="${f(r * 1.05)}" ry="${f(r)}" fill="#1f1820" opacity=".18"/>`;
  s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * 1.05)}" ry="${f(r)}" fill="${i % 2 ? RED : RED_L}" stroke="${RED_D}" stroke-width=".7"/>`;
  s += `<path d="M${f(x - r * 0.9)} ${f(y + r * 0.35)}Q${f(x)} ${f(y + r * 1.15)} ${f(x + r * 0.9)} ${f(y + r * 0.35)}Q${f(x)} ${f(y + r * 0.7)} ${f(x - r * 0.9)} ${f(y + r * 0.35)}Z" fill="${GOLD}"/>`;
  s += `<path d="M${f(x - r * 0.5)} ${f(y - r * 0.85)}l${f(r * 0.25)} ${f(-r * 0.55)}l${f(r * 0.25)} ${f(r * 0.5)}l${f(r * 0.25)} ${f(-r * 0.55)}l${f(r * 0.25)} ${f(r * 0.6)}" fill="${GOLD}" stroke="${GOLD_D}" stroke-width=".5"/>`;
  s += `<circle cx="${f(x - r * 0.2)}" cy="${f(y - r * 0.1)}" r="${f(r * 0.28)}" fill="none" stroke="${GOLD}" stroke-width=".7" opacity=".8"/>`;
  return s;
}

export function dragonSVG({ flip = false, phase = 0 } = {}) {
  const n = 12, segs = [];
  for (let i = 0; i < n; i++) { const x = 30 + i * 13, y = 22 + Math.sin(i * 0.6 + phase) * 9; segs.push([x, y, 6 + i * 0.5]); }
  let s = '';
  // the tail: a fringed gold and red fan behind the last segment
  const [tx, ty] = segs[0];
  for (let j = -2; j <= 2; j++) s += `<path d="M${f(tx)} ${f(ty)}L${f(tx - 22)} ${f(ty + j * 6 - 2)}" stroke="${j % 2 ? RED : GOLD}" stroke-width="3" stroke-linecap="round"/>`;
  // the body, tail to head, so each segment overlaps the one behind it
  segs.forEach(([x, y, r], i) => { s += segment(x, y, r, i); });
  // little legs with gold claws under two segments
  for (const i of [3, 8]) { const [x, y, r] = segs[i]; s += `<path d="M${f(x)} ${f(y + r * 0.8)}l3 7l4 1" stroke="${RED_D}" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="${f(x + 7)}" cy="${f(y + r * 0.8 + 8)}" r="1.4" fill="${GOLD}"/>`; }
  // the head (redrawn after Monti: "Redraw the head. Looks like a Carp"): a parade dragon's head, open-jawed, with a
  // long snout ending in a curled nose, a big eye under a heavy gold brow, branching horns swept back, long curling
  // whiskers, a beard under the chin and a flowing mane over the neck where it meets the body
  const [nx, ny] = segs[n - 1], O = [nx + 9, ny - 3], L = (x, y) => `${f(O[0] + x)} ${f(O[1] + y)}`;
  const strand = (x0, y0, x1, y1, bend, w, col) => { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + bend; return `<path d="M${L(x0, y0 - w)}Q${L(mx, my - w * 0.6)} ${L(x1, y1)}Q${L(mx, my + w * 0.6)} ${L(x0, y0 + w)}Z" fill="${col}"/>`; };
  // the mane, behind everything: flame-like locks streaming back over the neck
  const mane = [[-2, -12, -30, -20, -6, 3.2, GOLD], [0, -6, -32, -8, -4, 3.4, CREAM], [-2, -1, -30, 4, 2, 3.4, GOLD], [0, 4, -26, 14, 4, 3, RED_L], [2, -10, -22, -24, -4, 2.6, RED_L], [4, 7, -18, 18, 5, 2.6, GOLD], [-1, -8, -24, -12, -2, 2.4, GOLD_D]];
  for (const m of mane) s += strand(...m);
  // horns: two branching antlers swept back, the far one darker
  for (const [dx, col] of [[5, GOLD_D], [0, GOLD]]) s += `<path d="M${L(4 + dx, -12)}Q${L(-2 + dx, -20)} ${L(-10 + dx, -27)}M${L(-1 + dx, -18)}Q${L(1 + dx, -24)} ${L(-1 + dx, -29)}" stroke="${col}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  // the open lower jaw, hanging a little, and the dark mouth between the jaws
  s += `<path d="M${L(13, -1)}L${L(37, -2)}L${L(34, 7)}L${L(13, 2)}Z" fill="${RED_D}"/>`;
  s += `<path d="M${L(16, 2)}Q${L(26, 4)} ${L(31, 3)}Q${L(29, 7)} ${L(22, 6)}Z" fill="#e88a8a"/>`;   // the tongue
  s += `<path d="M${L(10, 2)}Q${L(22, 3)} ${L(34, 6)}Q${L(36, 9)} ${L(33, 11)}Q${L(20, 13)} ${L(6, 8)}Q${L(4, 4)} ${L(10, 2)}Z" fill="${RED}" stroke="${RED_D}" stroke-width=".8"/>`;
  let teeth = ''; for (let x = 20; x <= 34; x += 4.5) teeth += `M${L(x, -1.6)}l1.4 2.4l1.4 -2.4Z`; for (let x = 22; x <= 32; x += 5) teeth += `M${L(x, 4 + (x - 22) * 0.18)}l1.3 -2.2l1.3 2.2Z`;
  s += `<path d="${teeth}" fill="${CREAM}"/>`;
  // the beard: a gold fringe under the chin
  for (let j = 0; j < 5; j++) s += strand(8 + j * 4, 9 + j * 0.6, 4 + j * 4, 19 + (j % 2) * 3, 1, 1.4, j % 2 ? CREAM : GOLD);
  // the upper head: the skull behind a heavy brow, a long snout and a curled nose at its tip
  s += `<path d="M${L(-5, -8)}Q${L(-2, -15)} ${L(8, -15)}Q${L(16, -16)} ${L(19, -11)}Q${L(25, -9)} ${L(30, -10)}Q${L(36, -13)} ${L(39, -8)}Q${L(41, -3)} ${L(37, -2)}L${L(13, -1)}Q${L(6, 3)} ${L(-2, 4)}Q${L(-8, 1)} ${L(-5, -8)}Z" fill="${RED}" stroke="${RED_D}" stroke-width=".8"/>`;
  s += `<path d="M${L(20, -5)}Q${L(28, -6)} ${L(35, -4)}" stroke="${RED_L}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;   // a lighter ridge along the snout
  s += `<path d="M${L(35, -9)}q3 -1 3 2q0 2 -2.4 1.4" stroke="${GOLD}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;   // the curled nostril
  s += `<path d="M${L(-3, 1)}Q${L(4, -2)} ${L(9, 1)}" stroke="${GOLD}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;   // a gold scroll on the cheek
  // the eye, big, under a heavy gold brow
  s += `<ellipse cx="${f(O[0] + 12)}" cy="${f(O[1] - 7)}" rx="4.2" ry="3.6" fill="${CREAM}" stroke="${RED_D}" stroke-width=".6"/><circle cx="${f(O[0] + 13.2)}" cy="${f(O[1] - 6.8)}" r="2.1" fill="#2a1e18"/><circle cx="${f(O[0] + 12.4)}" cy="${f(O[1] - 7.8)}" r=".7" fill="#ffffff"/>`;
  s += `<path d="M${L(5, -11)}Q${L(12, -18)} ${L(21, -11.5)}" stroke="${GOLD_D}" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M${L(5, -11)}Q${L(12, -18)} ${L(21, -11.5)}" stroke="${GOLD}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  // long whiskers curling from the snout, and the pearl held ahead of the open mouth
  s += `<path d="M${L(37, -4)}q8 -6 14 -2q4 3 1 6M${L(30, -2)}q4 10 -4 16q-4 3 -8 0" stroke="${GOLD}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  s += `<circle cx="${f(O[0] + 47)}" cy="${f(O[1] + 9)}" r="4.6" fill="${CREAM}" stroke="${GOLD}" stroke-width="1.2"/><circle cx="${f(O[0] + 45.8)}" cy="${f(O[1] + 7.8)}" r="1.3" fill="#ffffff"/>`;
  const body = flip ? `<g transform="translate(244 0) scale(-1 1)">${s}</g>` : s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -34 264 96" width="100%" height="100%" aria-hidden="true">${body}</svg>`;
}
