// Porchlight Birds — fireworks over the porch (New Year's Eve and New Year's night; the Fourth of July will share them).
// One burst is a small SVG: a ring of sparks round a bright heart, in one or two colours. The porch screen launches
// them into the sky layer (behind the porch frame, like the birds) and animates them with the Web Animations API.
//   fireworkSVG({ seed, colors, kind }) -> SVG string, viewBox -50 -50 100 100
//     kind 'peony' (round, sparks ending in dots), 'willow' (long drooping trails) or 'ring' (a thin hoop of dots)
//   FIREWORK_COLORS.new_year -> the palettes a holiday's bursts pick from

export const FIREWORK_COLORS = {
  new_year: [['#ffd76a', '#fff4c8'], ['#ff7aa8', '#ffd0e0'], ['#7ae0d0', '#e0fff8'], ['#b9a0ff', '#ffffff'], ['#ffd76a', '#7ae0d0']],
};
export const FIREWORK_KINDS = ['peony', 'willow', 'ring'];

function rng(seed) { let a = 2166136261 >>> 0; for (const ch of String(seed)) a = Math.imul(a ^ ch.charCodeAt(0), 16777619); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n) => String(Math.round(n * 10) / 10);

export function fireworkSVG({ seed = 1, colors = FIREWORK_COLORS.new_year[0], kind = 'peony' } = {}) {
  const r = rng(seed), [c1, c2] = colors;
  const n = kind === 'ring' ? 22 : 16 + Math.floor(r() * 6);
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.12, len = kind === 'ring' ? 40 : 30 + r() * 14, col = i % 2 && c2 ? c2 : c1;
    const x = Math.cos(a) * len, y = Math.sin(a) * len;
    if (kind === 'willow') {
      const mx = Math.cos(a) * len * 0.6, my = Math.sin(a) * len * 0.6;
      s += `<path d="M${f(Math.cos(a) * 6)} ${f(Math.sin(a) * 6)}Q${f(mx)} ${f(my - 4)} ${f(x)} ${f(y + 12)}" stroke="${col}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".9"/>`;
    } else if (kind === 'ring') {
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="2" fill="${col}"/>`;
    } else {
      s += `<path d="M${f(Math.cos(a) * 8)} ${f(Math.sin(a) * 8)}L${f(x * 0.9)} ${f(y * 0.9)}" stroke="${col}" stroke-width="1.5" stroke-linecap="round" opacity=".85"/><circle cx="${f(x)}" cy="${f(y)}" r="2.2" fill="${col}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" width="100%" height="100%" aria-hidden="true" class="firework-art">`
    + `<circle r="22" fill="${c1}" opacity=".16"/>${s}<circle r="4" fill="#fffbe8"/></svg>`;
}
