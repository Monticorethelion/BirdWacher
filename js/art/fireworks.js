// Porchlight Birds — fireworks over the porch (New Year's Eve and New Year's night; the Fourth of July will share them).
// One burst is a small SVG: a ring of cut-paper sparks, in one or two colours. The porch screen launches
// them into the sky layer (behind the porch frame, like the birds) and animates them with the Web Animations API.
//   fireworkSVG({ seed, colors, kind }) -> SVG string, viewBox -50 -50 100 100
//     kind 'peony' (thin rays from a bright flash, a star at each tip), 'willow' (long drooping trails) or 'ring' (a thin hoop of dots)
//   FIREWORK_COLORS.new_year -> the palettes a holiday's bursts pick from

export const FIREWORK_COLORS = {
  bonfire_night: [['#e0403a', '#ffd76a'], ['#5ad06a', '#ffffff'], ['#c86ae0', '#ffd76a'], ['#ffd76a', '#ffffff'], ['#5a9ae0', '#ffffff']],   // far off over the village
  fourth_of_july: [['#e0403a', '#fff6dc'], ['#ffffff', '#5a7ae0'], ['#5a7ae0', '#ffffff'], ['#f05a4a', '#ffffff'], ['#ffffff', '#e0403a']],   // red, white and blue (Monti: "New year's and fourth of July could use similar fireworks")
  new_year: [['#ffd76a', '#fff6dc'], ['#fff6dc', '#ffd76a'], ['#f2c75a', '#ffffff'], ['#ffe08a', '#dfe3ee'], ['#ffffff', '#f2c75a']],   // gold and white with a touch of silver (Monti: "a silver and gold look like sparkles")
};
export const FIREWORK_KINDS = ['peony', 'willow'];   // ('ring', a hoop of dots, read as a pearl wreath; kept for later)

/** the rising shell: a bright spark head with a tapering, slightly wavy tail and two sparks dropping off it
 *  (viewBox 0 0 12 48, head at the top; uid keeps its gradient's id apart from other trails in flight) */
export function fireworkTrailSVG(color = '#ffd76a', uid = 'fwt') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 48" width="100%" height="100%" aria-hidden="true">`
    + `<defs><linearGradient id="${uid}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d0"/><stop offset=".35" stop-color="${color}" stop-opacity=".8"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`
    + `<path d="M4.4 5C3.6 14 7.6 22 5.4 30S6.6 42 6 47C6.6 42 8.4 36 7.4 30S8.6 14 7.6 5Z" fill="url(#${uid}g)"/>`
    + `<circle cx="6" cy="5" r="4.6" fill="${color}" opacity=".35"/><circle cx="6" cy="5" r="2.6" fill="#fffdf0"/>`
    + `<circle cx="2.4" cy="20" r="1.1" fill="${color}" opacity=".8"/><circle cx="9.6" cy="29" r=".9" fill="${color}" opacity=".6"/></svg>`;
}

function rng(seed) { let a = 2166136261 >>> 0; for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 16777619); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n) => String(Math.round(n * 10) / 10);

export function fireworkSVG({ seed = 1, colors = FIREWORK_COLORS.new_year[0], kind = 'peony' } = {}) {
  // cut-paper sparks: each petal is a tapered paper shape with a cream edge, so a burst reads at phone size
  const r = rng(seed), [c1, c2] = colors, edge = '#fff6dc';
  const n = kind === 'ring' ? 18 : kind === 'peony' ? 18 + Math.floor(r() * 4) : 12 + Math.floor(r() * 4);
  let under = '', s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.1, col = i % 2 && c2 ? c2 : c1, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    if (kind === 'willow') {
      // a long drooping trail, fat at the head and thinning as it falls
      const L = 30 + r() * 8, hx = ca * 12, hy = sa * 12, ex = ca * L, ey = sa * L + 14, mx = ca * L * 0.7, my = sa * L * 0.7 - 2, w = 3.2;
      const d = `M${f(hx + px * w)} ${f(hy + py * w)}Q${f(mx + px * w * 0.7)} ${f(my + py * w * 0.7)} ${f(ex)} ${f(ey)}Q${f(mx - px * w * 0.7)} ${f(my - py * w * 0.7)} ${f(hx - px * w)} ${f(hy - py * w)}Z`;
      under += `<path d="${d}"/>`; s += `<path d="${d}" fill="${col}"/>`;
    } else if (kind === 'ring') {
      const x = ca * 38, y = sa * 38;
      under += `<circle cx="${f(x)}" cy="${f(y)}" r="4.4"/>`; s += `<circle cx="${f(x)}" cy="${f(y)}" r="3.2" fill="${col}"/>`;
      if (i % 3 === 0) { const x2 = ca * 24, y2 = sa * 24; under += `<circle cx="${f(x2)}" cy="${f(y2)}" r="3"/>`; s += `<circle cx="${f(x2)}" cy="${f(y2)}" r="2" fill="${c2 || c1}"/>`; }
    } else {
      // a peony: narrow paper strips tapering out from a hollow heart, gaps between them, a little star at each tip
      const L = 32 + r() * 8, w = 2, b = 6;
      const P = (t, o) => `${f(ca * t + px * o)} ${f(sa * t + py * o)}`;
      const d = `M${P(b, -w * 0.5)}L${P(L * 0.55, -w)}L${P(L, 0)}L${P(L * 0.55, w)}L${P(b, w * 0.5)}Z`;
      const st = []; for (let q = 0; q < 10; q++) { const rr = q % 2 ? 1.6 : 3.8, aa = a + q * Math.PI / 5; st.push(`${f(ca * (L + 5) + Math.cos(aa) * rr)} ${f(sa * (L + 5) + Math.sin(aa) * rr)}`); }
      const sd = `M${st.join('L')}Z`;
      under += `<path d="${d}"/><path d="${sd}"/>`;
      s += `<path d="${d}" fill="${col}"/><path d="${sd}" fill="${c2 || c1}"/>`;
    }
  }
  const heart = '', core = `<circle r="6" fill="${c1}" opacity=".5"/><circle r="3.6" fill="#fffbe8"/>`;   // a bright flash where it burst, never a dark hole
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" width="100%" height="100%" aria-hidden="true" class="firework-art">`
    + `<g fill="${edge}" stroke="${edge}" stroke-width="${kind === 'peony' ? 0.9 : 2.4}" stroke-linejoin="round" opacity="${kind === 'peony' ? 0.6 : 0.9}">${under}${heart}</g>${s}${core}</svg>`;
}
