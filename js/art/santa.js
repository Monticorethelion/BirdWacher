// Porchlight Birds — Santa's sleigh, for the Christmas Eve fly-by over the porch (js/data/holidays.js says when).
// A small cut-paper sleigh and four reindeer, the lead one with a glowing red nose, heading right
// (flip:true heads left). Drawn far off in the sky, behind the porch frame, like the birds crossing it.
//   santaSVG({ flip = false }) -> SVG string, viewBox 0 0 200 64, width/height 100%

const f = (n) => String(Math.round(n * 10) / 10);

function reindeer(x, y, phase, nose) {
  // phase 0 or 1: the two halves of a gallop, so the team does not move in lockstep
  const fl = phase ? [[x + 6, y + 3], [x + 12, y + 8]] : [[x + 5, y + 3], [x + 8, y + 10]];
  const bl = phase ? [[x - 5, y + 3], [x - 12, y + 7]] : [[x - 5, y + 3], [x - 8, y + 10]];
  const leg = (pts) => `<path d="M${f(pts[0][0])} ${f(pts[0][1])}L${f(pts[1][0])} ${f(pts[1][1])}" stroke="#6b4a30" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  let s = '';
  s += leg(fl) + leg([[fl[0][0] - 2, fl[0][1]], [fl[1][0] - 3, fl[1][1] + 1]]);
  s += leg(bl) + leg([[bl[0][0] + 2, bl[0][1]], [bl[1][0] + 3, bl[1][1] - 1]]);
  s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="8" ry="4" fill="#9a6b44"/>`;
  s += `<ellipse cx="${f(x - 1)}" cy="${f(y + 1.6)}" rx="5.4" ry="1.8" fill="#e8d6b8" opacity=".8"/>`;
  s += `<path d="M${f(x - 7.6)} ${f(y - 1)}l-2.6 -1.6l1 2.6z" fill="#f4ead5"/>`;                                       // tail
  s += `<path d="M${f(x + 5)} ${f(y - 2)}L${f(x + 9)} ${f(y - 8)}L${f(x + 12)} ${f(y - 7)}L${f(x + 8.6)} ${f(y - 0.6)}Z" fill="#9a6b44"/>`;   // neck
  s += `<ellipse cx="${f(x + 12.4)}" cy="${f(y - 8.4)}" rx="3.6" ry="2.4" fill="#9a6b44" transform="rotate(14 ${f(x + 12.4)} ${f(y - 8.4)})"/>`;
  s += `<circle cx="${f(x + 12.6)}" cy="${f(y - 9.4)}" r=".7" fill="#2a1e18"/>`;
  s += `<path d="M${f(x + 10.4)} ${f(y - 10.4)}l-2 -5.4M${f(x + 9.4)} ${f(y - 13)}l-2.6 -0.6M${f(x + 8.8)} ${f(y - 14.6)}l1.2 -2.4M${f(x + 12)} ${f(y - 10.6)}l1 -5.4M${f(x + 12.6)} ${f(y - 13.6)}l2.4 -1.2" stroke="#6b4a30" stroke-width="1.1" stroke-linecap="round" fill="none"/>`;
  s += nose
    ? `<circle cx="${f(x + 16)}" cy="${f(y - 7.6)}" r="5" fill="url(#santaNose)"/><circle cx="${f(x + 15.8)}" cy="${f(y - 7.8)}" r="1.5" fill="#ff4a3a"/>`
    : `<circle cx="${f(x + 15.8)}" cy="${f(y - 7.8)}" r="1.1" fill="#3a2a22"/>`;
  s += `<path d="M${f(x + 4)} ${f(y - 3.4)}c1.6 1.2 3.4 1.6 5 1" stroke="#c8322a" stroke-width="1.4" fill="none"/>`;    // collar
  return s;
}

export function santaSVG({ flip = false } = {}) {
  const team = [[106, 30, 0], [130, 26, 1], [154, 22, 0], [178, 18, 1]];
  let deer = '';
  team.forEach(([x, y, p], i) => { deer += reindeer(x, y, p, i === team.length - 1); });
  // the reins: from the sleigh's front, past each reindeer's collar
  const reins = `<path d="M70 38C90 36 100 30 ${team.map(([x, y]) => `${x + 6} ${y - 2.6}`).join(' L')}" stroke="#7a5a3a" stroke-width=".9" fill="none" opacity=".9"/>`;
  const sleigh = `
    <path d="M14 47C24 50 58 50 72 46c5 -1.4 7 -5 4 -7" stroke="#d8b04a" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M26 42v5M58 42v5" stroke="#d8b04a" stroke-width="1.6"/>
    <path d="M14 26C14 36 18 43 30 43H62c6 0 10 -4 10 -10c0 -3 -2 -5 -4 -5H44C40 28 38 24 34 24H22C18 24 14 22 14 26Z" fill="#c8322a"/>
    <path d="M18 34C26 37 50 37 70 33" stroke="#e6b84e" stroke-width="1.2" fill="none" opacity=".9"/>
    <path d="M14 26c-3 -3 -1 -7 3 -6" stroke="#e6b84e" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <ellipse cx="26" cy="22" rx="9" ry="8" fill="#6f8a4a"/><path d="M20 17c4 -3 9 -3 12 0" stroke="#4f6a34" stroke-width="1.4" fill="none"/>
    <rect x="21" y="12" width="6" height="5" rx="1" fill="#3f6fc8"/><path d="M24 12v5" stroke="#f2c14e" stroke-width="1"/>
    <path d="M38 28c0 -8 4 -12 9 -12s8 4 8 12z" fill="#c8322a"/>
    <path d="M37.6 27.6h18" stroke="#fbf6ea" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="48" cy="13" r="4.2" fill="#f2c8a8"/>
    <path d="M44 14c0 5 2 8 4.4 8s4.2 -3 4.2 -8c-1.4 1.4 -7 1.4 -8.6 0z" fill="#fbf6ea"/>
    <path d="M43.6 11.4c1 -6 8 -7 10 -2c1.2 2.6 3.4 3 5 1.6" fill="#c8322a" stroke="#c8322a" stroke-width=".6"/>
    <path d="M43.4 11.6h9.4" stroke="#fbf6ea" stroke-width="2" stroke-linecap="round"/>
    <circle cx="59.2" cy="10.6" r="1.8" fill="#fbf6ea"/>
    <circle cx="49.6" cy="12.6" r=".6" fill="#2a1e18"/>
    <path d="M55 22c3 1 6 4 7 8" stroke="#c8322a" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 64" width="100%" height="100%" aria-hidden="true" class="santa-art">`
    + `<defs><radialGradient id="santaNose"><stop offset="0" stop-color="#ff5a46" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a46" stop-opacity="0"/></radialGradient></defs>`
    + `<g${flip ? ' transform="translate(200 0) scale(-1 1)"' : ''}>${reins}${deer}${sleigh}</g></svg>`;
}
