// Settings sheet (gear in the HUD): back up, move or restore a save, and see the game version.
import { openSheet, esc, fmtNum, toast } from './ui.js';
import { ICONS } from './art/icons.js';
import * as engine from './engine.js';
import { REGIONS } from './data/birds.js';
import { BACKUP_KEY, UPDATE_KEY, NEWER_KEY, CORRUPT_KEY, GAME_VERSION, exportSave, readImport, summarize } from './save.js';
import { openHelp } from './help.js';
import { HOLIDAYS, ALL_HOLIDAYS, holidayWanted, holidaysAllOn } from './data/holidays.js';
import { setPreview } from './preview.js';
import { ALERT_KINDS, alertsSupported, quietOf, quietWords, hourWord, alertPermission, alertPrefs, setAlertPref, askAlertPermission, openPhoneSettings, alertsChanged } from './alerts.js';

export const GEAR_SVG = `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="4.2"/><path d="M16 3.5v4M16 24.5v4M3.5 16h4M24.5 16h4M7.2 7.2l2.8 2.8M22 22l2.8 2.8M7.2 24.8 10 22M22 10l2.8-2.8"/><circle cx="16" cy="16" r="8.6"/></svg>`;

function storageGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
function regionName(id) { return REGIONS.find(r => r.id === id)?.name || 'no porch yet'; }
function fmtWhen(t) { try { return new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return ''; } }
const n = (count, word) => (Math.floor(count) === 1 ? word : word + 's');
function summaryHTML(sum) {
  return `<ul class="set-sum">
    <li><b>${esc(regionName(sum.homeRegion))}</b> porch</li>
    <li><b>${sum.birds}</b> ${n(sum.birds, 'bird')} on the list · <b>${sum.photos}</b> ${n(sum.photos, 'photo')} · <b>${sum.keepsakes}</b> ${n(sum.keepsakes, 'keepsake')}</li>
    <li><b>${fmtNum(sum.coins)}</b> ${n(sum.coins, 'coin')} · <b>${fmtNum(sum.trinkets)}</b> ${n(sum.trinkets, 'trinket')} · <b>${fmtNum(sum.feathers)}</b> ${n(sum.feathers, 'feather')}</li>
    <li class="note">last played ${esc(fmtWhen(sum.lastTick))}</li>
  </ul>`;
}

async function copyText(text, ta) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try { ta.hidden = false; ta.value = text; ta.focus(); ta.select(); return document.execCommand('copy'); } catch { return false; }
}
/** Save the text as a file. Resolves true once it is stored, false when the player backs out of choosing a place. */
async function download(text) {
  const d = new Date();
  const name = `porchlight-save-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  // the Android app has no downloads of its own: its SaveFile plugin asks where to put the file (SaveFilePlugin.java)
  const app = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.SaveFile;
  if (app) return (await app.save({ name, text })).saved;
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

/** One switch per holiday: its porch decorations on or off (Settings, "Holiday decorations"). */
export function holidaySwitchHTML(h, on) {
  return `<button class="set-hol ${on ? 'on' : 'off'}" data-act="holiday" data-holiday="${esc(h.id)}" role="switch" aria-checked="${on}">
    <span class="set-hol-text"><b>${esc(h.name)}</b><small>${esc(h.blurb)}</small></span>
    <span class="set-hol-state" aria-hidden="true">${on ? 'On' : 'Off'}</span></button>`;
}
const PREVIEW_TIMES = [['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']];
/** The holidays this home keeps: every-home ones and those of its region (none of the regional ones before a home is chosen). */
const homeHolidays = (state) => HOLIDAYS.filter(h => h.regions === 'all' || h.regions.includes(state.homeRegion));
export function holidaysCardHTML(state) {
  return `<section class="paper set-card set-hols">
      <span class="tape mint"></span>
      <div class="label">Holiday decorations</div>
      <p class="note">The porch dresses up for holidays by your phone's date. Just for looks.</p>
      ${holidaySwitchHTML(ALL_HOLIDAYS, holidaysAllOn(state.holidays))}
      ${holidaysAllOn(state.holidays) ? `<div class="set-hol-each">${homeHolidays(state).map(h => holidaySwitchHTML(h, holidayWanted(h, state.holidays))).join('')}</div>` : ''}
      <div class="set-prev">
        <div class="set-prev-h">Preview on the porch</div>
        <p class="note">See how the porch looks for a holiday at any time of day, right now. Nothing else changes.</p>
        ${homeHolidays(state).map(h => `<div class="set-prev-row"><b>${esc(h.name)}</b><div class="set-btns">
          ${PREVIEW_TIMES.map(([tod, word]) => `<button class="btn secondary" data-act="preview" data-holiday="${esc(h.id)}" data-tod="${tod}">${word}</button>`).join('')}
          ${h.id === 'christmas' ? `<button class="btn" data-act="preview" data-holiday="christmas" data-tod="night" data-santa="1">Christmas Eve, with Santa</button>` : ''}
        </div></div>`).join('')}
      </div>
    </section>`;
}

/** A switch for one kind of alert (the holiday switch's look). `blocked`: the phone has notifications off, so it shows that instead. */
function alertSwitchHTML(k, on, blocked = false) {
  let html = holidaySwitchHTML(k, on).replace('data-act="holiday" data-holiday', 'data-act="alert" data-alert');
  if (blocked) html = html.replace('class="set-hol ', 'disabled class="set-hol blocked ').replace(/(<span class="set-hol-state" aria-hidden="true">)[^<]*/, '$1Blocked');
  return html;
}
const QUIET_SWITCH = { id: 'quiet', name: 'Quiet hours', blurb: 'Alerts due in these hours wait till they end. Pick your own if you sleep by day.' };
const hourSelect = (id, h, label, blocked) => `<select class="set-hour" data-quiet="${id}" aria-label="${label}"${blocked ? ' disabled' : ''}>
    ${Array.from({ length: 24 }, (_, i) => `<option value="${i}"${i === h ? ' selected' : ''}>${hourWord(i)}</option>`).join('')}</select>`;
/** The quiet-hours switch, the two hour pickers (while it is on) and the sentence under them (1.32.0). */
export function quietHTML(prefs = alertPrefs(), blocked = false) {
  const q = quietOf(prefs);
  const note = !prefs.quiet ? 'Alerts come whenever the news does, day or night.'
    : !q ? 'Start and end are the same hour, so nothing is held back.'
    : `${quietWords(prefs)}: anything due then waits till ${hourWord(q.to)}.`;
  return `<div class="set-quiet">
      ${alertSwitchHTML(QUIET_SWITCH, prefs.quiet, blocked)}
      ${prefs.quiet ? `<div class="set-quiet-hours">From ${hourSelect('quietFrom', prefs.quietFrom, 'Quiet hours start', blocked)} to ${hourSelect('quietTo', prefs.quietTo, 'Quiet hours end', blocked)}</div>` : ''}
      <p class="note">${note} Everything stays on your phone.</p>
    </div>`;
}
/**
 * Settings, "Phone alerts" (1.32.0). `perm`: 'granted' | 'denied' | 'prompt' | 'unsupported' (the browser) | null (still asking the phone).
 */
export function alertsCardHTML(perm, prefs = alertPrefs()) {
  const sw = k => alertSwitchHTML(k, prefs[k.id], perm === 'denied');
  const body = perm === 'unsupported' ? '<p class="note">Alerts come with the Android app: a heads-up on your phone when rare bird news comes in or the feeder runs empty.</p>'
    : perm === null ? '<p class="note">Asking the phone...</p>'
    : `${perm === 'denied' ? `<p class="note">Notifications are turned off for Porchlight Birds in your phone's settings, so these can't show yet.</p>
        <div class="set-btns"><button class="btn secondary" data-act="alert-phone">Open the phone's settings</button></div>`
      : perm === 'prompt' ? `<p class="note">The phone hasn't been asked yet.</p>
        <div class="set-btns"><button class="btn sun" data-act="alert-ask">Allow notifications</button></div>` : ''}
      ${ALERT_KINDS.map(sw).join('')}
      ${quietHTML(prefs, perm === 'denied')}`;
  return `<section class="paper set-card set-alerts"><span class="tape blue"></span><div class="label">Phone alerts</div>${body}</section>`;
}

/** Open the settings sheet. ctx: {store}. */
export function openSettings(ctx) {
  const { store } = ctx;
  const state = store.get();
  const corrupt = storageGet(CORRUPT_KEY);
  const kept = [BACKUP_KEY, UPDATE_KEY, NEWER_KEY].map(slot => ({ slot, ...readImport(storageGet(slot)) })).filter(k => k.ok);
  const sheet = openSheet(`
    <button class="sheet-x" data-act="close" aria-label="Close">${ICONS.close}</button>
    <h2 class="set-h">Settings</h2>
    ${store.outdated || store.newerUnsaved ? `<p class="set-warn">${esc(noticeText(store.outdated ? 'outdated' : 'newer-unsaved'))}</p>` : store.readOnly ? `<p class="set-warn">Your save could not be read, so nothing is being saved right now to keep it safe. Copy the damaged save below before closing the game.</p>` : ''}
    ${store.failing ? `<p class="set-warn">Nothing is being saved right now, because storage is full or blocked here. Download your save below before closing the game.</p>` : ''}
    <button class="btn secondary help-open" data-act="help">How the porch works</button>
    ${alertsCardHTML(alertsSupported() ? null : 'unsupported')}
    ${holidaysCardHTML(state)}
    <section class="paper set-card">
      <span class="tape"></span>
      <div class="label">Your scrapbook</div>
      ${summaryHTML(summarize(state))}
      <div class="set-btns">
        <button class="btn secondary" data-act="copy">Copy save</button>
        <button class="btn secondary" data-act="download">Download .json</button>
        <button class="btn secondary" data-act="show">Show text</button>
      </div>
      <textarea class="set-ta" data-ta="out" readonly hidden aria-label="Save text"></textarea>
      <p class="note">Keep a copy somewhere safe, or use it to carry your porch to another phone.</p>
    </section>
    <section class="paper set-card">
      <span class="tape pink"></span>
      <div class="label">Bring in a save</div>
      <textarea class="set-ta" data-ta="in" placeholder="Paste a save here" aria-label="Paste a save"></textarea>
      <div class="set-btns">
        <button class="btn secondary" data-act="file">Open a .json file</button>
        <button class="btn" data-act="check">Check it</button>
      </div>
      <input type="file" accept="application/json,.json,text/plain" data-file hidden>
      <div data-out="check"></div>
    </section>
    ${kept.length || corrupt ? `<section class="paper set-card">
      <span class="tape mint"></span>
      <div class="label">Kept copies</div>
      ${kept.map((k, i) => `<p class="note">An earlier save was set aside (before an update or an import).</p>${summaryHTML(k.summary)}
        ${k.newer ? '<p class="note">It is from a newer version of the game. Update the game to put it back.</p>' : `<div class="set-btns"><button class="btn secondary" data-act="restore" data-kept="${i}">Put this one back</button></div>`}`).join('')}
      ${corrupt ? `<p class="note">A save that could not be read is kept here, untouched.</p>
        <div class="set-btns"><button class="btn secondary" data-act="copy-corrupt">Copy damaged save</button></div>` : ''}
    </section>` : ''}
    <p class="set-ver note">Porchlight Birds v${esc(GAME_VERSION)} · save format ${engine.VERSION}</p>
  `);
  const el = sheet.el;
  el.classList.add('set-sheet');
  const out = el.querySelector('[data-ta="out"]');
  const inp = el.querySelector('[data-ta="in"]');
  const checkOut = el.querySelector('[data-out="check"]');
  const fileInput = el.querySelector('[data-file]');
  checkOut.setAttribute('role', 'status');
  let pending = null;
  const drawAlerts = async (focusSel) => {
    const perm = await alertPermission();
    const box = el.querySelector('.set-alerts'); if (!box) return;
    box.outerHTML = alertsCardHTML(perm);
    if (focusSel) el.querySelector(focusSel)?.focus();
  };
  if (alertsSupported()) drawAlerts();
  // back from the phone's own settings: show what is true now
  const onBack = () => { if (!document.hidden && el.isConnected) drawAlerts(); };
  document.addEventListener('visibilitychange', onBack);
  new MutationObserver((_, o) => { if (!el.isConnected) { document.removeEventListener('visibilitychange', onBack); o.disconnect(); } }).observe(document.getElementById('overlay'), { childList: true });

  function check(text) {
    const r = readImport(text);
    if (r.newer) Object.assign(r, { ok: false, error: 'That save is from a newer version of the game, and this one would lose the birds it doesn\'t know. Update the game first, then bring it in.' });
    pending = r.ok ? r : null;
    checkOut.innerHTML = r.ok
      ? `<div class="set-confirm">${summaryHTML(r.summary)}
          <p class="set-warn">This replaces the porch you have now. Your current save is kept as a backup.</p>
          <div class="set-btns"><button class="btn berry" data-act="apply">Replace my porch</button><button class="btn secondary" data-act="cancel">Not now</button></div></div>`
      : `<p class="set-warn">${esc(r.error)}</p>`;
  }
  const flush = () => { try { window.dispatchEvent(new Event('porchlight:flush')); } catch {} };   // the latest porch notes go into the copy
  function swapIn(next, btn) {
    if (!next || !next.state) return;
    flush();
    if (!store.replace(next.state, next.extras, next.slot)) btn.parentElement.outerHTML = `<p class="set-warn" role="alert">There is no room to save that here, so nothing was changed. Download your current save first to be safe, then free some space and try again.</p>`;
  }

  fileInput.onchange = async () => {
    const f = fileInput.files?.[0]; if (!f) return;
    try { const text = await f.text(); inp.value = text.slice(0, 2_000_000); check(text); } catch { checkOut.innerHTML = `<p class="set-warn">That file could not be opened.</p>`; }
  };
  el.addEventListener('change', e => {
    const sel = e.target.closest('select[data-quiet]'); if (!sel) return;
    const id = sel.dataset.quiet;
    const prefs = setAlertPref(id, sel.value); alertsChanged();
    el.querySelector('.set-quiet').outerHTML = quietHTML(prefs);
    el.querySelector(`select[data-quiet="${id}"]`)?.focus();
  });
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    const text = () => { flush(); return exportSave(store.get()); };
    if (act === 'close') sheet.close();
    else if (act === 'holiday') {
      const id = b.dataset.holiday, on = b.getAttribute('aria-checked') !== 'true';
      const res = store.dispatch('setHoliday', { holidayId: id, on });
      if (res && res.ok !== false) {
        // the one switch for every holiday shows or hides the switches for each one, so the card is drawn again
        if (id === ALL_HOLIDAYS.id) el.querySelector('.set-hols').outerHTML = holidaysCardHTML(store.get());
        else { const h = HOLIDAYS.find(x => x.id === id); if (h) b.outerHTML = holidaySwitchHTML(h, on); }
        el.querySelector(`.set-hol[data-holiday="${id}"]`)?.focus();
      }
    }
    else if (act === 'alert') {
      const id = b.dataset.alert, on = b.getAttribute('aria-checked') !== 'true';
      const prefs = setAlertPref(id, on); alertsChanged();
      if (id === QUIET_SWITCH.id) el.querySelector('.set-quiet').outerHTML = quietHTML(prefs);   // shows or hides the hour pickers
      else { const k = ALERT_KINDS.find(x => x.id === id); b.outerHTML = alertSwitchHTML(k, on); }
      el.querySelector(`[data-alert="${id}"]`)?.focus();
    }
    else if (act === 'alert-ask') { await askAlertPermission(); alertsChanged(); drawAlerts('.set-alerts [data-alert]'); }
    else if (act === 'alert-phone') { if (!(await openPhoneSettings())) toast('Open your phone\'s Settings, then Apps, Porchlight Birds, Notifications.'); }
    else if (act === 'preview') {
      setPreview({ holiday: b.dataset.holiday, timeOfDay: b.dataset.tod, santa: !!b.dataset.santa });
      sheet.close();
      if (ctx.go && store.get().homeRegion) ctx.go('porch');
    }
    else if (act === 'help') openHelp(() => document.querySelector('.hud-gear'));
    else if (act === 'copy') toast(await copyText(text(), out) ? 'Save copied. Paste it somewhere safe.' : 'Could not copy. Use "Show text" and copy it by hand.');
    else if (act === 'download') { try { if (await download(text())) toast('Save downloaded.'); } catch { toast('Download is blocked here. Try "Copy save".'); } }
    else if (act === 'show') { out.hidden = !out.hidden; if (!out.hidden) { out.value = text(); out.focus(); out.select(); } }
    else if (act === 'file') { fileInput.value = ''; fileInput.click(); }   // emptied, so that the same file counts as a new choice
    else if (act === 'check') check(inp.value);
    else if (act === 'cancel') { pending = null; checkOut.innerHTML = ''; }
    else if (act === 'apply') swapIn(pending, b);
    else if (act === 'restore') {
      if (b.dataset.sure) swapIn(kept[b.dataset.kept], b);   // the two trade places
      else { b.dataset.sure = '1'; b.textContent = 'Tap again to swap them'; b.classList.replace('secondary', 'berry'); }
    }
    else if (act === 'copy-corrupt') toast(await copyText(corrupt, out) ? 'Damaged save copied.' : 'Could not copy it.');
  });
  return sheet;
}

/** The card for when saving has stopped working. */
export function openNotSaving(ctx) {
  const { el, close } = openSheet(`
    <button class="sheet-x" data-act="close" aria-label="Close">${ICONS.close}</button>
    <h2>Your porch isn't being saved</h2>
    <p>Storage is full or blocked here. If you close the game now, what you did since the last save is lost.</p>
    <p>Download your save in Settings first, then free some space. Once there is room, the game saves again by itself.</p>
    <button class="btn" data-act="settings">Open Settings</button>`, { center: true });
  el.classList.add('help-sheet');
  el.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') close();
    else if (act === 'settings') openSettings(ctx);
  });
}

/** The one-off toast after loading, if the save needed care. */
export function noticeText(notice) {
  if (notice === 'outdated') return 'The game was updated in another tab, but this one still has the old version. Nothing is saved here, so carry on in the other tab.';
  if (notice === 'newer-unsaved') return 'Your save is from a newer version of the game, and there is no room to set it aside. Nothing will be saved this visit, so it stays safe. Update the game to play on.';
  if (notice === 'newer') return 'Your save is from a newer version of the game, and this one doesn\'t know everything in it. The whole save is set aside safely, behind the gear button up top.';
  if (notice === 'corrupt') return 'Your old save could not be read, so a fresh porch was started. The old one is set aside safely, behind the gear button up top.';
  if (notice === 'corrupt-unsaved') return 'Your save could not be read. Nothing will be saved this visit, so it stays safe. See Settings.';
  return '';
}
