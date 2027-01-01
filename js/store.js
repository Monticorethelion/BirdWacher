// Store: owns the single game state object, persistence, and the tick loop.
// All rules live in engine.js (pure functions). Screens never mutate state directly:
// they call store.dispatch(actionName, payload) and re-render on store.subscribe().
import { now } from './clock.js';
import * as engine from './engine.js';
import { SAVE_KEY, isNewer, loadSave, writeImport } from './save.js';

const RELOAD_KEY = 'porchlight.reloadedForUpdate';   // this tab's own (sessionStorage): it has just reloaded to get a newer version
const listeners = new Set();
const eventListeners = new Set();
const actionListeners = new Set();
let state = null;
let saved = null;          // the save text this tab last read or wrote: other text in storage is another tab's newer save
let readOnly = false;      // set when an unreadable save could not be set aside: never overwrite it
let failing = false;       // the last save did not go through: storage is full or blocked
let failedAt = 0;          // when that last happened; 0 again once a minute of saving has gone well
let toldFailed = false;    // the player knows about this spell
let replaced = false;      // another game has been put in, and the page is about to load again
let newerUnsaved = false;  // the save is from a newer version and there is no room to set it aside: leave it alone
let outdated = false;      // another tab runs a newer version and reloading didn't bring it: this tab leaves the save alone
let notice = null;         // 'upgraded' | 'corrupt' | 'corrupt-unsaved' | null, shown once by the shell

function storage() { try { return window.localStorage; } catch { return { getItem: () => null, setItem() { throw new Error('no storage'); } }; } }
function stored() { try { return storage().getItem(SAVE_KEY); } catch { return null; } }
function load() {
  saved = stored();
  try { outdated = !!sessionStorage.getItem(RELOAD_KEY) && isNewer(saved); sessionStorage.removeItem(RELOAD_KEY); } catch {}   // still the old files (offline, or a cached answer)
  const r = loadSave(outdated ? { getItem: () => saved, setItem() {} } : storage(), now());   // read-only: no copy needed
  readOnly = outdated || r.readOnly; notice = outdated ? 'outdated' : r.notice; newerUnsaved = notice === 'newer-unsaved';
  if (notice === 'corrupt' || notice === 'corrupt-unsaved') console.info('save unreadable, starting fresh:', notice);
  return r.state;
}
function save() {
  if (readOnly || stored() !== saved) return;   // another tab's newer save stays
  const text = JSON.stringify(state);
  try {
    localStorage.setItem(SAVE_KEY, text); saved = text; failing = false;
    if (now() - failedAt > 60_000) { failedAt = 0; toldFailed = false; }
  } catch (e) { console.warn('save failed', e); failing = true; failedAt = now(); }
}
/** Carry on from the save another open tab has written since this one last looked. True when there was one. */
function takeOver() {
  const text = stored();
  if (readOnly || text === saved) return false;
  if (isNewer(text)) {   // the game was updated and runs in another tab: stop writing, and reload once to get the new version too
    readOnly = true;
    try { sessionStorage.setItem(RELOAD_KEY, '1'); location.reload(); } catch {}
    return true;
  }
  const r = loadSave(storage(), now());
  if (r.notice === 'corrupt' || r.notice === 'corrupt-unsaved') { saved = text; return false; }   // damaged: the open game replaces it
  if (r.state.createdAt !== state.createdAt) { readOnly = true; location.reload(); return true; }   // imported or reset there: another game
  state = r.state; saved = text;
  return true;
}
/** The phone's time-zone offset at the game clock's time (minutes, as Date#getTimezoneOffset): the porch keeps the phone's hours. */
function tzNow() { try { return new Date(now()).getTimezoneOffset(); } catch { return null; } }
function emit(events) {
  for (const fn of listeners) { try { fn(state); } catch (e) { console.error(e); } }
  if (events && events.length) for (const ev of events) for (const fn of eventListeners) { try { fn(ev, state); } catch (e) { console.error(e); } }
}

export const store = {
  init() {
    state = load();
    engine.setTimeZone(state, tzNow());   // before the catch-up, so the nights while away are nights
    const events = engine.advance(state, now()) || [];
    save();
    emit(events);
    setInterval(() => store.tick(), 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) store.tick(); else save(); });
    window.addEventListener('pagehide', save);
    return state;
  },
  /** Current state. Treat as read-only. */
  get() { return state; },
  /** Advance the simulation to the current clock time. Called every second. */
  tick() {
    if (takeOver() && document.hidden) return emit();   // the tab in view runs the game (and gets its events); this one follows
    engine.setTimeZone(state, tzNow());   // travel or daylight saving: a no-op unless the offset changed
    const events = engine.advance(state, now()) || [];
    save();
    emit(events);
  },
  /** Run engine.actions[name](state, payload, now). Returns {ok, error?, events?, ...}. */
  dispatch(name, payload) {
    const fn = engine.actions[name];
    if (!fn) { console.error('unknown action', name); return { ok: false, error: 'unknown action' }; }
    takeOver();
    engine.advance(state, now());
    const res = fn(state, payload || {}, now()) || { ok: true };
    save();   // at once: the next tick of another tab starts from here
    emit(res.events || []);
    for (const fn of actionListeners) { try { fn(name, res); } catch (e) { console.error(e); } }
    return res;
  },
  /** fn(state) on every change (including each 1s tick). Returns unsubscribe. */
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  /** fn(actionName, result) after every dispatch: the player changed something, so what lies ahead may differ (js/alerts.js). Returns unsubscribe. */
  onAction(fn) { actionListeners.add(fn); return () => actionListeners.delete(fn); },
  /** fn(event, state) for engine events (bird arrived, gift left, trip finished...). Returns unsubscribe. */
  onEvent(fn) { eventListeners.add(fn); return () => eventListeners.delete(fn); },
  /** One-time load notice for the shell ('upgraded' | 'corrupt' | 'corrupt-unsaved' | null). */
  takeNotice() { const n = notice; notice = null; return n; },
  /** True while saves do not go through because storage is full or blocked. */
  get failing() { return failing; },
  /** True once each time saving stops working, for the shell to tell the player. */
  takeFailing() { const tell = failing && !toldFailed; if (tell) toldFailed = true; return tell; },
  /** True when this tab has an older version than another one and so leaves the save alone. */
  get outdated() { return outdated; },
  /** True when saving is switched off to protect a save from a newer version. */
  get newerUnsaved() { return newerUnsaved; },
  /** True when saving is switched off to protect a save. */
  get readOnly() { return readOnly; },
  /** Replace the whole game with an imported (already migrated) state. The old save goes to the backup slot, or to the one given. */
  replace(next, extras, slot) {
    if (replaced) return true;   // a second tap before the page has loaded again: it would put the new game over the kept one
    if (!writeImport(storage(), next, extras, slot)) return false;
    replaced = readOnly = true;          // the pagehide/visibility save must not write the old state back over it
    location.reload();
    return true;
  },
  /** Debug: wipe the save and reload. */
  reset() { readOnly = true; try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem('porchlight.clockOffset'); } catch {} location.reload(); },
  save,
};
