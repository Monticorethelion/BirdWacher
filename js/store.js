// Store: owns the single game state object, persistence, and the tick loop.
// All rules live in engine.js (pure functions). Screens never mutate state directly:
// they call store.dispatch(actionName, payload) and re-render on store.subscribe().
import { now } from './clock.js';
import * as engine from './engine.js';
import { SAVE_KEY, loadSave, writeImport } from './save.js';

const listeners = new Set();
const eventListeners = new Set();
const actionListeners = new Set();
let state = null;
let saved = null;          // the save text this tab last read or wrote: other text in storage is another tab's newer save
let readOnly = false;      // set when an unreadable save could not be set aside: never overwrite it
let notice = null;         // 'upgraded' | 'corrupt' | 'corrupt-unsaved' | null, shown once by the shell

function storage() { try { return window.localStorage; } catch { return { getItem: () => null, setItem() { throw new Error('no storage'); } }; } }
function stored() { try { return storage().getItem(SAVE_KEY); } catch { return null; } }
function load() {
  saved = stored();
  const r = loadSave(storage(), now());
  readOnly = r.readOnly; notice = r.notice;
  if (notice === 'corrupt' || notice === 'corrupt-unsaved') console.info('save unreadable, starting fresh:', notice);
  return r.state;
}
function save() {
  if (readOnly || stored() !== saved) return;   // another tab's newer save stays
  const text = JSON.stringify(state);
  try { localStorage.setItem(SAVE_KEY, text); saved = text; } catch (e) { console.warn('save failed', e); }
}
/** Carry on from the save another open tab has written since this one last looked. True when there was one. */
function takeOver() {
  const text = stored();
  if (readOnly || text === saved) return false;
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
  /** True when saving is switched off to protect an unreadable save. */
  get readOnly() { return readOnly; },
  /** Replace the whole game with an imported (already migrated) state. The old save goes to the backup slot, or to the one given. */
  replace(next, extras, slot) {
    if (!writeImport(storage(), next, extras, slot)) return false;
    readOnly = true;          // the pagehide/visibility save must not write the old state back over it
    location.reload();
    return true;
  },
  /** Debug: wipe the save and reload. */
  reset() { readOnly = true; try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem('porchlight.clockOffset'); } catch {} location.reload(); },
  save,
};
