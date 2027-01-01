// App shell: HUD, tab navigation, screen mounting. Owned by the foundation.
import { store } from './store.js';
import { now, skip } from './clock.js';
import { h, toast, fmtNum, keepFocus, count } from './ui.js';
import { ICONS } from './art/icons.js';
import { openSettings, openNotSaving, noticeText, GEAR_SVG } from './settings.js';
import { beforeNotes } from './screens/xwords.js';
import { openPurse } from './help.js';
import { keepOffline } from './offline.js';

const TABS = [
  { id: 'porch', label: 'Porch', icon: 'porch' },
  { id: 'shop', label: 'Shop', icon: 'shop' },
  { id: 'studio', label: 'Studio', icon: 'studio' },
  { id: 'journal', label: 'Journal', icon: 'journal' },
  { id: 'travel', label: 'Travel', icon: 'travel' },
];
// Each screen module exports: mount(el, ctx) -> optional cleanup fn; optional badge(state) -> number|string|''.
const LOADERS = {
  porch: () => import('./screens/porch.js'),
  shop: () => import('./screens/shop.js'),
  studio: () => import('./screens/studio.js'),
  journal: () => import('./screens/journal.js'),
  travel: () => import('./screens/travel.js'),
  onboarding: () => import('./screens/onboarding.js'),
};
const modules = {};
let current = null, cleanup = null;
const screenEl = document.getElementById('screen');
const tabsEl = document.getElementById('tabs');
const hudEl = document.getElementById('hud');

const ctx = { store, now, toast, go, ICONS };

async function loadModule(id) {
  if (!modules[id]) {
    try { modules[id] = await LOADERS[id](); }
    catch (e) { console.warn(`screen "${id}" not available`, e); modules[id] = { mount(el) { el.innerHTML = `<div class="placeholder"><h2>${id}</h2><p class="note">This page of the scrapbook is still blank.</p></div>`; } }; }
  }
  return modules[id];
}

export async function go(id, params) {
  const mod = await loadModule(id);
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  current = id;
  screenEl.innerHTML = ''; screenEl.scrollTop = 0; screenEl.dataset.screen = id;
  const chrome = id !== 'onboarding';
  hudEl.hidden = !chrome; tabsEl.hidden = !chrome;
  cleanup = mod.mount(screenEl, { ...ctx, params: params || {} }) || null;
  renderTabs(); fitTabs();
}
/** With large text a long tab name can outgrow its tab: then all five get a smaller one. */
function fitTabs() {
  tabsEl.classList.remove('tight');
  tabsEl.classList.toggle('tight', [...tabsEl.querySelectorAll('.tab > span:not(.badge)')].some(s => s.offsetWidth > s.parentElement.clientWidth - 2));
}
window.addEventListener('resize', fitTabs);
document.fonts?.addEventListener?.('loadingdone', fitTabs);   // the stand-in font is wider than ours

const tabName = (label, badge) => label + (!badge ? '' : /\d/.test(badge) ? `, ${badge} new` : ', something new');
function renderTabs() {
  const s = store.get();
  tabsEl.innerHTML = '';
  for (const t of TABS) {
    let badge = '';
    try { badge = modules[t.id]?.badge?.(s) || ''; } catch {}
    const b = h(`<button class="tab" data-tab="${t.id}" ${current === t.id ? 'aria-current="page"' : ''} aria-label="${tabName(t.label, badge)}">${ICONS[t.icon] || ''}<span>${t.label}</span><span class="badge">${badge}</span></button>`);
    b.onclick = () => { if (current !== t.id) go(t.id); };
    tabsEl.appendChild(b);
  }
}

let lastHud = '';
function renderHud() {
  const s = beforeNotes(store.get());   // an expedition's rewards show once its field notes are opened
  const key = `${Math.floor(s.coins)}|${Math.floor(s.trinkets)}|${Math.floor(s.feathers)}`;
  if (key === lastHud) return;
  const prev = lastHud.split('|');
  lastHud = key;
  const vals = [['coins', s.coins, 'coin'], ['trinkets', s.trinkets, 'trinket'], ['feathers', s.feathers, 'feather']];
  hudEl.innerHTML = vals.map(([k, v, icon], i) =>
    `<button type="button" class="chip ${prev.length === 3 && prev[i] !== String(Math.floor(v)) ? 'bump' : ''}" data-currency="${k}" title="${k}" aria-label="${count(v, icon)}: what are these?">${ICONS[icon] || ''}<b>${fmtNum(v)}</b></button>`).join('')
    + `<button class="hud-gear" type="button" data-act="settings" aria-label="Settings" title="Settings">${GEAR_SVG}</button>`;
}

function refreshBadges() {
  const s = store.get();
  for (const b of tabsEl.children) {
    let badge = '';
    try { badge = modules[b.dataset.tab]?.badge?.(s) || ''; } catch {}
    const el = b.querySelector('.badge'); if (el.textContent !== String(badge)) { el.textContent = badge; b.setAttribute('aria-label', tabName(TABS.find(t => t.id === b.dataset.tab).label, badge)); }
  }
}

/** Saving has stopped working: say so once, when no other card is up or on its way. */
function warnNotSaving() {
  const s = store.get();
  if (s.homeRegion && !s.away && !document.getElementById('overlay').children.length && store.takeFailing()) openNotSaving(ctx);
}

/** Android's Back button (MainActivity.java). True when the game used it: a card closed, Arrange mode or a Studio part ended, or back to the porch. */
window.porchlightBack = () => {
  const click = sel => { const b = document.querySelector(sel); if (b) b.click(); return !!b; };
  if (document.getElementById('overlay').children.length) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })); return true; }
  if (current === 'onboarding') { const ob = document.querySelector('.ob:not([data-step="cover"])'); if (ob) ob.dispatchEvent(new Event('back')); return !!ob; }
  if (click('.porch.arranging .pb-arrange')) return true;
  if (click('.st-setup.step [data-act="done"]')) return true;
  if (current && current !== 'porch') { go('porch'); return true; }
  return false;
};

async function start() {
  const s = store.init();
  keepFocus(document.getElementById('app'), screenEl);
  store.subscribe(() => { renderHud(); refreshBadges(); setTimeout(warnNotSaving); });   // after the tap that got here has opened its own card
  hudEl.addEventListener('click', e => {
    if (e.target.closest('[data-act="settings"]')) return openSettings(ctx);
    const key = e.target.closest('[data-currency]')?.dataset.currency;
    if (key) openPurse(key, store.get(), () => hudEl.querySelector(`[data-currency="${key}"]`));
  });
  renderHud();
  // Optional global notifier (toasts for engine events on any screen, away recap, etc.).
  try { const n = await import('./screens/notify.js'); n.install?.({ ...ctx }); } catch (e) { console.warn('notify not available', e); }
  // 1.32.0: phone alerts (Android app only) and the daily visit
  try { (await import('./alerts.js')).installAlerts(ctx); } catch (e) { console.warn('alerts not available', e); }
  try { (await import('./screens/daily.js')).installDaily(ctx); } catch (e) { console.warn('daily visit not available', e); }
  await go(s.homeRegion ? 'porch' : 'onboarding');
  // the first page is up; the other tabs load behind it, and each brings its badge
  const loaded = Promise.all(TABS.map(t => loadModule(t.id))).then(refreshBadges);
  const msg = noticeText(store.takeNotice());
  const tell = () => (store.get().away || document.getElementById('overlay').children.length ? setTimeout(tell, 600) : toast(msg));   // after the away recap, which would sweep it off
  if (msg) setTimeout(tell, 600);
  // Debug hooks for testing: window.game.skip(ms), window.game.store, window.game.go('shop')
  window.game = { store, go, now, skip: ms => { skip(ms); store.tick(); return now(); } };
  if ('serviceWorker' in navigator && location.protocol === 'https:') keepOffline(loaded);
}
start();
