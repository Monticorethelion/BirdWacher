// Porchlight Birds — the paper dragon, for the Lunar New Year fly-by over the porch (js/data/holidays.js says when).
// A cut-paper dragon like a festival kite: a red head with a gold mane, whiskers and a pearl held ahead of it, and a long
// body of red and gold scalloped segments in a gentle wave, ending in a fringed tail. Heading right (flip:true heads
// left). Drawn far off in the sky, behind the porch frame, like the birds and Santa's sleigh.
//   dragonSVG({ flip = false, phase = 0 }) -> SVG string, viewBox -10 -30 250 90, width/height 100%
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
  // the head, ahead of the first segment
  const [hx0, hy0] = segs[n - 1], hx = hx0 + 20, hy = hy0 - 3;
  for (let j = 0; j < 6; j++) { const a = -2.4 + j * 0.42; s += `<path d="M${f(hx - 6)} ${f(hy - 4)}L${f(hx - 6 + Math.cos(a) * 16)} ${f(hy - 4 + Math.sin(a) * 16)}" stroke="${j % 2 ? GOLD : GOLD_D}" stroke-width="2.4" stroke-linecap="round"/>`; }   // the mane
  s += `<path d="M${f(hx - 14)} ${f(hy - 9)}Q${f(hx + 2)} ${f(hy - 14)} ${f(hx + 16)} ${f(hy - 4)}L${f(hx + 20)} ${f(hy + 2)}Q${f(hx + 8)} ${f(hy + 6)} ${f(hx + 18)} ${f(hy + 9)}Q${f(hx)} ${f(hy + 14)} ${f(hx - 14)} ${f(hy + 8)}Q${f(hx - 20)} ${f(hy)} ${f(hx - 14)} ${f(hy - 9)}Z" fill="${RED}" stroke="${RED_D}" stroke-width=".8"/>`;
  s += `<path d="M${f(hx - 2)} ${f(hy + 9)}Q${f(hx + 8)} ${f(hy + 6)} ${f(hx + 17)} ${f(hy + 9)}" fill="none" stroke="${CREAM}" stroke-width="1.6"/>`;          // the jaw line
  s += `<path d="M${f(hx - 6)} ${f(hy - 11)}l-6 -10M${f(hx + 1)} ${f(hy - 12)}l-2 -11" stroke="${GOLD}" stroke-width="2.2" stroke-linecap="round"/>`;                 // antlers
  s += `<ellipse cx="${f(hx + 4)}" cy="${f(hy - 4)}" rx="3.4" ry="2.8" fill="${CREAM}"/><circle cx="${f(hx + 5)}" cy="${f(hy - 4)}" r="1.6" fill="#2a1e18"/>`;     // the eye
  s += `<path d="M${f(hx + 18)} ${f(hy + 1)}q12 -2 18 6M${f(hx + 17)} ${f(hy + 4)}q10 4 12 12" stroke="${GOLD}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;   // whiskers
  s += `<circle cx="${f(hx + 36)}" cy="${f(hy + 12)}" r="5" fill="${CREAM}" stroke="${GOLD}" stroke-width="1.2"/><circle cx="${f(hx + 34.6)}" cy="${f(hy + 10.6)}" r="1.4" fill="#ffffff"/>`;   // the pearl
  const body = flip ? `<g transform="translate(240 0) scale(-1 1)">${s}</g>` : s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -30 250 90" width="100%" height="100%" aria-hidden="true">${body}</svg>`;
}
