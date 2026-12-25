// Porchlight Birds — Santa's sleigh, for the Christmas Eve fly-by over the porch (js/data/holidays.js says when).
// A small cut-paper sleigh and four reindeer, a lantern glowing on the sleigh's front, heading right
// (flip:true heads left). Drawn far off in the sky, behind the porch frame, like the birds crossing it.
//   santaSVG({ flip = false }) -> SVG string, viewBox -12 -14 224 88 (the art is drawn in 0..200 x 0..64), width/height 100%

const f = (n) => String(Math.round(n * 10) / 10);

function reindeer(x, y, phase) {
  // phase 0 or 1: the two halves of a gallop, so the team does not move in lockstep
  const fl = phase ? [[x + 6, y + 3], [x + 12, y + 8]] : [[x + 5, y + 3], [x + 8, y + 10]];
  const bl = phase ? [[x - 5, y + 3], [x - 12, y + 7]] : [[x - 5, y + 3], [x - 8, y + 10]];
  const leg = (pts) => `<path d="M${f(pts[0][0])} ${f(pts[0][1])}L${f(pts[1][0])} ${f(pts[1][1])}" stroke="#6b4a30" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
  let s = '';
  s += leg(fl) + leg([[fl[0][0] - 2, fl[0][1]], [fl[1][0] - 3, fl[1][1] + 1]]);
  s += leg(bl) + leg([[bl[0][0] + 2, bl[0][1]], [bl[1][0] + 3, bl[1][1] - 1]]);
  s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="8" ry="4" fill="#9a6b44"/>`;
  s += `<ellipse cx="${f(x - 1)}" cy="${f(y + 1.6)}" rx="5.4" ry="1.8" fill="#e8d6b8" opacity=".8"/>`;
  s += `<path d="M${f(x - 7.6)} ${f(y - 1)}l-2.6 -1.6l1 2.6z" fill="#f4ead5"/>`;                                       // tail
  s += `<path d="M${f(x + 5)} ${f(y - 2)}L${f(x + 9)} ${f(y - 8)}L${f(x + 12)} ${f(y - 7)}L${f(x + 8.6)} ${f(y - 0.6)}Z" fill="#9a6b44"/>`;   // neck
  s += `<ellipse cx="${f(x + 12.4)}" cy="${f(y - 8.4)}" rx="3.6" ry="2.4" fill="#9a6b44" transform="rotate(14 ${f(x + 12.4)} ${f(y - 8.4)})"/>`;
  s += `<circle cx="${f(x + 12.6)}" cy="${f(y - 9.4)}" r=".7" fill="#2a1e18"/>`;
  s += `<path d="M${f(x + 10.4)} ${f(y - 10.4)}l-2 -5.4M${f(x + 9.4)} ${f(y - 13)}l-2.6 -0.6M${f(x + 8.8)} ${f(y - 14.6)}l1.2 -2.4M${f(x + 12)} ${f(y - 10.6)}l1 -5.4M${f(x + 12.6)} ${f(y - 13.6)}l2.4 -1.2" stroke="#6b4a30" stroke-width="1.5" stroke-linecap="round" fill="none"/>`;
  s += `<circle cx="${f(x + 15.8)}" cy="${f(y - 7.8)}" r="1.1" fill="#3a2a22"/>`;
  s += `<path d="M${f(x + 4)} ${f(y - 3.4)}c1.6 1.2 3.4 1.6 5 1" stroke="#c8322a" stroke-width="1.4" fill="none"/>`;    // collar
  return s;
}

export function santaSVG({ flip = false } = {}) {
  const team = [[106, 30, 0], [130, 26, 1], [154, 22, 0], [178, 18, 1]];
  let deer = '';
  team.forEach(([x, y, p]) => { deer += reindeer(x, y, p); });
  // the reins: from the sleigh's front, past each reindeer's collar
  const reins = `<path d="M70 38C90 36 100 30 ${team.map(([x, y]) => `${x + 6} ${y - 2.6}`).join(' L')}" stroke="#7a5a3a" stroke-width=".9" fill="none" opacity=".9"/>`;
  // a faint trail of sparkles behind the sleigh, so the motion reads far off
  const trail = [[8, 40, 1.6, 0.8], [-2, 34, 1.3, 0.6], [-8, 44, 1.1, 0.45], [-12, 30, 0.9, 0.3]].map(([x, y, r, o]) => `<path d="M${x} ${y - r * 2}L${x + r * 0.5} ${y - r * 0.5}L${x + r * 2} ${y}L${x + r * 0.5} ${y + r * 0.5}L${x} ${y + r * 2}L${x - r * 0.5} ${y + r * 0.5}L${x - r * 2} ${y}L${x - r * 0.5} ${y - r * 0.5}Z" fill="#fff3c4" opacity="${o}"/>`).join('');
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
    <path d="M55 22c3 1 6 4 7 8" stroke="#c8322a" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M72 30v-6" stroke="#4a3a30" stroke-width="1.2"/><circle cx="72" cy="27" r="9" fill="url(#santaLamp)"/>
    <rect x="69.6" y="23.6" width="4.8" height="6" rx="1.2" fill="#ffe7a0" stroke="#4a3a30" stroke-width=".9"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -14 224 88" width="100%" height="100%" aria-hidden="true" class="santa-art">`
    + `<defs><radialGradient id="santaLamp"><stop offset="0" stop-color="#ffe08a" stop-opacity=".85"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>`
    // cut from paper like the birds: a pale edge round every piece and a soft offset shadow
    + `<filter id="santaPaper" x="-10%" y="-20%" width="120%" height="150%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.1" result="d"/><feFlood flood-color="#f6eedc"/><feComposite in2="d" operator="in" result="edge"/><feOffset in="d" dx="1.2" dy="2" result="o"/><feFlood flood-color="#1f1820" flood-opacity=".3"/><feComposite in2="o" operator="in" result="sh"/><feMerge><feMergeNode in="sh"/><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`
    + `<g${flip ? ' transform="translate(200 0) scale(-1 1)"' : ''}>${trail}<g filter="url(#santaPaper)">${reins}${deer}${sleigh}</g></g></svg>`;
}
