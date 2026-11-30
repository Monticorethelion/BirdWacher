// Store: owns the single game state object, persistence, and the tick loop.
// All rules live in engine.js (pure functions). Screens never mutate state directly:
// they call store.dispatch(actionName, payload) and re-render on store.subscribe().
import { now } from './clock.js';
import * as engine from './engine.js';

const SAVE_KEY = 'porchlight.save.v1';
const listeners = new Set();
const eventListeners = new Set();
let state = null;
let saveTimer = null;

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return engine.migrate ? engine.migrate(JSON.parse(raw)) : JSON.parse(raw);
  } catch (e) { console.warn('save unreadable, starting fresh', e); }
  return engine.createInitialState(now());
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { console.warn('save failed', e); }
}
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(save, 400); }
function emit(events) {
  for (const fn of listeners) { try { fn(state); } catch (e) { console.error(e); } }
  if (events && events.length) for (const ev of events) for (const fn of eventListeners) { try { fn(ev, state); } catch (e) { console.error(e); } }
}

export const store = {
  init() {
    state = load();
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
    const events = engine.advance(state, now()) || [];
    scheduleSave();
    emit(events);
  },
  /** Run engine.actions[name](state, payload, now). Returns {ok, error?, events?, ...}. */
  dispatch(name, payload) {
    const fn = engine.actions[name];
    if (!fn) { console.error('unknown action', name); return { ok: false, error: 'unknown action' }; }
    engine.advance(state, now());
    const res = fn(state, payload || {}, now()) || { ok: true };
    scheduleSave();
    emit(res.events || []);
    return res;
  },
  /** fn(state) on every change (including each 1s tick). Returns unsubscribe. */
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  /** fn(event, state) for engine events (bird arrived, gift left, trip finished...). Returns unsubscribe. */
  onEvent(fn) { eventListeners.add(fn); return () => eventListeners.delete(fn); },
  /** Debug: wipe the save and reload. */
  reset() { try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem('porchlight.clockOffset'); } catch {} location.reload(); },
  save,
};
