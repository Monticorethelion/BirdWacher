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
/** Open a bottom sheet (or centred card with {center:true}). Returns {el, close}. {label} names it when it has no heading.
 *  Tapping the dimmed backdrop closes it unless {modal:true}; Escape and Android's Back close every card. */
export function openSheet(html, opts = {}) {
  const root = document.getElementById('overlay');
  watchOverlay(root);
  if (!root.children.length) opener = placeOf(document.activeElement);
  root.innerHTML = '';
  const el = h(`<div class="sheet ${opts.center ? 'center' : ''}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`);
  root.appendChild(el);
  const close = () => { if (el.isConnected) root.innerHTML = ''; if (opts.onClose) opts.onClose(); };
  root.onclick = e => { if (e.target === root && !opts.modal) close(); };
  top = { el, close };
  if (opts.label) el.setAttribute('aria-label', opts.label);
  el.addEventListener('scroll', () => el.classList.toggle('scrolled', el.scrollTop > 24), { passive: true });   // its name slides in beside the close button
  setBackground(root, true);
  if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
  // some cards fill themselves in right after opening: name the dialog by its heading once it is there
  queueMicrotask(() => {
    const t = el.querySelector('h1, h2, h3, .label'); if (t && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', t.textContent.trim());
    el.dataset.title = el.getAttribute('aria-label') || '';
  });
  return { el, close };
}
// While a card is up, the page behind it is out of reach for the keyboard and screen readers; when the last card
// goes (whatever closed it), the page comes back and focus returns to what opened the card.
let top = null, opener = null, watched = null;
function setBackground(root, away) { for (const n of root.parentElement.children) if (n.matches('.hud, .screen, .tabs')) n.inert = away; }
function watchOverlay(root) {
  if (watched === root) return;
  watched = root;
  new MutationObserver(() => {
    if (root.children.length) return;
    setBackground(root, false); top = null;
    const back = opener && (opener.el.isConnected ? opener.el : twinOf(opener)); opener = null;
    if (lostFocus()) (back || root.parentElement.querySelector('.screen'))?.focus({ preventScroll: true });   // the button may be gone: then the page itself
  }).observe(root, { childList: true });
  document.addEventListener('keydown', e => {
    // something laid over the card (a photo viewer) handles its own Escape first
    if (e.key === 'Escape' && !e.defaultPrevented && top && top.el.isConnected && root.lastElementChild === top.el) top.close();
  });
}
// Screens redraw by replacing their markup, which would drop the keyboard's (and TalkBack's) place on every tap.
// Remember which control has focus, and hand focus to its twin in the new markup.
const lostFocus = () => !document.activeElement || document.activeElement === document.body;
/** Where a control is, in terms that survive a redraw: its data-* attributes (or first class) and which match it was. */
function placeOf(el) {
  if (!el || el === document.body || !el.closest) return null;
  const data = [...el.attributes].filter(a => a.name.startsWith('data-'));
  const sel = el.tagName.toLowerCase() + (data.length ? data.map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : el.classList[0] ? '.' + CSS.escape(el.classList[0]) : '');
  const box = el.closest('[role="dialog"]');
  return { el, sel, box, nth: [...(box || document).querySelectorAll(sel)].indexOf(el) };
}
function twinOf(p) {
  const all = [...(p.box || document).querySelectorAll(p.sel)], ok = n => n && !n.disabled && !n.closest('[inert]') && n.getClientRects().length;
  return ok(all[p.nth]) ? all[p.nth] : all.find(ok);
}
export function keepFocus(app, fallback) {
  let held = null;
  app.addEventListener('focusin', e => { held = e.target.matches('button, a, summary, [role="button"]') ? placeOf(e.target) : null; });
  app.addEventListener('focusout', () => { const was = held; queueMicrotask(() => { if (held === was && was && was.el.isConnected && lostFocus()) held = null; }); });
  new MutationObserver(() => {
    if (!held || held.el.isConnected) return;
    const p = held; held = null;
    if (!lostFocus() || (p.box && !p.box.isConnected)) return;   // a closed card hands focus back itself
    (twinOf(p) || p.box || fallback).focus({ preventScroll: true });
  }).observe(app, { childList: true, subtree: true });
  app.addEventListener('keydown', e => {
    // things that act as buttons without being one, and the arrow keys along a row of tabs or choices
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"]:not(button)')) { e.preventDefault(); e.target.click(); return; }
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d || !e.target.matches('[role="tab"], [role="radio"]')) return;
    const tabs = [...e.target.closest('[role="tablist"], [role="radiogroup"]').querySelectorAll('[role="tab"], [role="radio"]:not([disabled])')];
    const next = tabs[(tabs.indexOf(e.target) + d + tabs.length) % tabs.length];
    e.preventDefault(); next.focus(); next.click();
  });
}
export function closeSheet() { const root = document.getElementById('overlay'); if (root) root.innerHTML = ''; }
export function fmtNum(n) {
  n = Math.floor(n || 0);
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k';
  return String(n);
}
export const CUR_WORD = { coins: ['coin', 'coins'], trinkets: ['trinket', 'trinkets'], feathers: ['golden feather', 'golden feathers'] };
/** What is still missing for a price, in words: "need 210 coins more" ('' when there is enough). */
export function shortfall(state, price) {
  const out = [];
  for (const k in CUR_WORD) { const need = ((price && price[k]) || 0) - Math.floor(state[k] || 0); if (need > 0) out.push(`${fmtNum(need)} ${CUR_WORD[k][need === 1 ? 0 : 1]}`); }
  return out.length ? `need ${out.join(' + ')} more` : '';
}
export const reduceMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
/** scrollTo/scrollIntoView behavior: glides, or jumps for players who asked for less motion. */
export const glide = () => (reduceMotion() ? 'auto' : 'smooth');
export function fmtDuration(ms) {
  let s = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(s / 3600); s -= hh * 3600; const m = Math.floor(s / 60); s -= m * 60;
  if (hh) return `${hh}h ${m}m`; if (m) return `${m}m ${s}s`; return `${s}s`;
}
/** A rough length of time that can't be read as metres: "50 minutes", "3 hours", "1h 20m" (the h shows what m is). */
export function shortTime(ms) {
  const m = Math.max(1, Math.round(ms / 60000)), hh = Math.floor(m / 60), mm = m % 60;
  return hh ? (mm ? `${hh}h ${mm}m` : `${hh} ${hh === 1 ? 'hour' : 'hours'}`) : `${mm} ${mm === 1 ? 'minute' : 'minutes'}`;
}
/** Small deterministic hash -> [0,1) for stable per-thing jitter (tilts, tape colours). */
export function hash01(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return ((x >>> 0) % 10000) / 10000; }
/** "1 coin", "12.5k coins": a number with its word. */
export const count = (n, word, many = word + 's') => { const t = fmtNum(n); return `${t} ${t === '1' ? word : many}`; };
/** The word with its first letter as a capital. */
export const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
/** A list in words: "A", "A and B", "A, B and C". */
export const andList = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
const NUM_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** A small number in words ("five"), a big one in figures. */
export const numWord = n => NUM_WORDS[n] || String(n);
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const RARITY_WORD = ['', 'common', 'uncommon', 'scarce', 'rare', 'very rare'];
/** The strips of tape that hold scrapbook cards. */
export const TAPES = ['', 'pink', 'mint', 'blue'];
/** The three currencies: the key in a price, and its icon (also the word for one). */
export const CUR = [['coins', 'coin'], ['trinkets', 'trinket'], ['feathers', 'feather']];
/** The word with "a" or "an" in front, by sound: an American Goldfinch, but a European Robin and a Ural Owl. */
export const withA = word => (/^(?!eu|ural)[aeiou]/i.test(word) ? 'an ' : 'a ') + word;
/** A place with "the" in front, where its name takes one: the Hokkaido Winter Marsh, but New Zealand Sanctuary Island. */
export const withThe = place => (/^New Zealand /.test(place) ? '' : 'the ') + place;
