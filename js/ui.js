// Tiny shared UI helpers. Owned by the foundation.
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
let toastHandler = null;
/** Route every toast through one placement-aware note slot (set by notify.js). */
export function setToastHandler(fn) { toastHandler = fn; }
export function toast(text) {
  if (toastHandler) { try { toastHandler(String(text)); return; } catch (e) { console.error(e); } }
  const root = document.getElementById('toasts'); if (!root) return;
  const el = h(`<div class="toast">${esc(text)}</div>`);
  root.appendChild(el); setTimeout(() => el.remove(), 3400);
  while (root.children.length > 3) root.firstElementChild.remove();
}
/** Open a bottom sheet (or centred card with {center:true}). Returns {el, close}. Tapping the dimmed backdrop closes it unless {modal:true}. */
export function openSheet(html, opts = {}) {
  const root = document.getElementById('overlay');
  root.innerHTML = '';
  const el = h(`<div class="sheet ${opts.center ? 'center' : ''}" role="dialog" aria-modal="true">${html}</div>`);
  root.appendChild(el);
  const close = () => { if (el.isConnected) root.innerHTML = ''; if (opts.onClose) opts.onClose(); };
  root.onclick = e => { if (e.target === root && !opts.modal) close(); };
  return { el, close };
}
export function closeSheet() { const root = document.getElementById('overlay'); if (root) root.innerHTML = ''; }
export function fmtNum(n) {
  n = Math.floor(n || 0);
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k';
  return String(n);
}
export function fmtDuration(ms) {
  let s = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(s / 3600); s -= hh * 3600; const m = Math.floor(s / 60); s -= m * 60;
  if (hh) return `${hh}h ${m}m`; if (m) return `${m}m ${s}s`; return `${s}s`;
}
/** Small deterministic hash -> [0,1) for stable per-thing jitter (tilts, tape colours). */
export function hash01(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return ((x >>> 0) % 10000) / 10000; }
