// Save safety: reading, upgrading, exporting and importing the one save slot.
// Pure apart from the `storage` object passed in (localStorage in the browser, a stub in tests).
//
// Rules:
//  - The save lives under SAVE_KEY forever. The key never changes; engine.migrate upgrades old shapes.
//  - Before an older-version save is rewritten in the new shape, the original text is copied to BACKUP_KEY,
//    or to UPDATE_KEY while BACKUP_KEY keeps another game (one that an import replaced).
//  - A save from a newer version is copied to NEWER_KEY before this version drops what it doesn't know. That copy stays
//    for as long as this version doesn't know everything in it; updates never touch it.
//  - A save that cannot be read is never silently overwritten: its text is kept under CORRUPT_KEY first.
//    If even that copy cannot be written, the store goes read-only for this session.
import * as engine from './engine.js';
import { BIRD_BY_ID } from './data/birds.js';

export const SAVE_KEY = 'porchlight.save.v1';
export const BACKUP_KEY = 'porchlight.save.backup';
export const UPDATE_KEY = 'porchlight.save.before-update';
export const NEWER_KEY = 'porchlight.save.newer';
export const CORRUPT_KEY = 'porchlight.save.corrupt';
export const GAME_VERSION = '1.28.0';
/**
 * Per-save notes kept by screens outside the engine state (the journal's porch-notes field log).
 * An export carries them under EXTRAS_FIELD so a save moved to another phone keeps its porch notes.
 */
export const EXTRA_KEYS = ['porchlight.journal.ledger'];
export const EXTRAS_FIELD = 'porchlightExtras';
const defaultStorage = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; } };

function get(storage, key) { try { return storage.getItem(key); } catch { return null; } }
function put(storage, key, value) { try { storage.setItem(key, value); return true; } catch { return false; } }

/** True when the parsed value looks like a Porchlight save at all (not just any JSON). */
export function looksLikeSave(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v)
    && (typeof v.lastTick === 'number' || typeof v.createdAt === 'number')
    && ('homeRegion' in v || 'coins' in v || 'journal' in v);
}

/**
 * True when a newer version of the game wrote this save text: a higher save version, or birds this version doesn't know
 * (new birds come without a new save version). A damaged journal entry is no bird.
 */
export function isNewer(text) {
  let s; try { s = JSON.parse(text); } catch { return false; }
  if (!looksLikeSave(s)) return false;
  const met = Object.keys(s.journal || {}).filter(id => typeof s.journal[id]?.visits === 'number'), home = Array.isArray(s.homeList) ? s.homeList : [];
  return s.version > engine.VERSION || [...met, ...home].some(id => typeof id === 'string' && /^[a-z]+(_[a-z]+)*$/.test(id) && !BIRD_BY_ID[id]);
}
/** True when the copy under BACKUP_KEY is of another game than this save. */
function keepsOther(storage, save) {
  try { const kept = JSON.parse(get(storage, BACKUP_KEY)); return looksLikeSave(kept) && kept.createdAt !== save.createdAt; } catch { return false; }
}
/**
 * Read the save from storage.
 * Returns {state, notice, readOnly}:
 *   notice: null | 'upgraded' | 'newer' | 'newer-unsaved' | 'corrupt' | 'corrupt-unsaved'
 *   readOnly: true when an unreadable or newer save could not be set aside (the caller must not overwrite it).
 */
export function loadSave(storage, nowMs) {
  const raw = get(storage, SAVE_KEY);
  if (raw === null || raw === undefined || raw === '') return { state: engine.createInitialState(nowMs), notice: null, readOnly: false };
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch { parsed = null; }
  if (!looksLikeSave(parsed)) {
    const kept = put(storage, CORRUPT_KEY, raw);
    return { state: engine.createInitialState(nowMs), notice: kept ? 'corrupt' : 'corrupt-unsaved', readOnly: !kept };
  }
  const oldVersion = typeof parsed.version === 'number' ? parsed.version : 0;
  let notice = null, readOnly = false;
  const newer = isNewer(raw);
  if (newer || oldVersion < engine.VERSION) {
    const slot = newer && !isNewer(get(storage, NEWER_KEY)) ? NEWER_KEY : keepsOther(storage, parsed) ? UPDATE_KEY : BACKUP_KEY;
    const kept = put(storage, slot, raw);
    notice = !newer ? 'upgraded' : kept ? 'newer' : 'newer-unsaved';
    readOnly = newer && !kept;   // no room for the copy: the save itself stays as it is
  }
  try { return { state: engine.migrate(parsed), notice, readOnly }; }
  catch (e) {
    const kept = put(storage, CORRUPT_KEY, raw);
    return { state: engine.createInitialState(nowMs), notice: kept ? 'corrupt' : 'corrupt-unsaved', readOnly: !kept };
  }
}

/** The save as JSON text, ready to copy or download, with the screens' per-save notes (EXTRA_KEYS) riding along. */
export function exportSave(state, storage = defaultStorage()) {
  const extras = {};
  if (storage) for (const k of EXTRA_KEYS) { const v = get(storage, k); if (typeof v === 'string' && v) extras[k] = v; }
  return JSON.stringify(Object.keys(extras).length ? { ...state, [EXTRAS_FIELD]: extras } : state);
}
/** The save text as stored, with the notes riding along as in an export. Text that is not a save stays as it is. */
function withExtras(raw, storage) {
  try { const v = JSON.parse(raw); return looksLikeSave(v) ? exportSave(v, storage) : raw; } catch { return raw; }
}
/** Only known keys, only strings, nothing huge. */
function cleanExtras(x) {
  const out = {};
  if (x && typeof x === 'object' && !Array.isArray(x)) for (const k of EXTRA_KEYS) if (typeof x[k] === 'string' && x[k].length < 2_000_000) out[k] = x[k];
  return out;
}

/**
 * Check pasted text before importing it. Never touches storage.
 * Returns {ok:true, state, extras, newer (from a newer version than this one), summary} or {ok:false, error}.
 */
export function readImport(text) {
  let parsed;
  try { parsed = JSON.parse(String(text || '').trim()); } catch { return { ok: false, error: 'That is not a complete save. Copy the whole text again, from the first { to the last }, and paste it here.' }; }
  if (!looksLikeSave(parsed)) return { ok: false, error: 'That text is not from Porchlight Birds. Use "Copy save" on the other phone and paste that here.' };
  const extras = cleanExtras(parsed[EXTRAS_FIELD]), newer = isNewer(text);
  delete parsed[EXTRAS_FIELD];
  let state;
  try { state = engine.migrate(parsed); } catch { return { ok: false, error: 'That save is damaged and cannot be loaded.' }; }
  if (!state.homeRegion) return { ok: false, error: 'That save never chose a home porch, so there is nothing to bring over.' };
  return { ok: true, state, extras, newer, summary: summarize(state) };
}

/** A few numbers that let the player recognise a save before they swap to it. */
export function summarize(state) {
  const journal = state.journal || {};
  let photos = 0, keepsakes = 0;
  for (const id of Object.keys(journal)) { photos += journal[id].photoCount || 0; if (journal[id].keepsakeAt) keepsakes++; }
  return {
    homeRegion: state.homeRegion, coins: Math.floor(state.coins), trinkets: Math.floor(state.trinkets), feathers: Math.floor(state.feathers),
    birds: (state.homeList || []).length, photos, keepsakes, lastTick: state.lastTick,
  };
}

/**
 * Swap in an imported save (and its per-save notes, if it carried any). The save it replaces is kept under `slot`, with its own notes.
 * All or nothing: false means something did not fit, and storage is as it was.
 */
export function writeImport(storage, state, extras, slot = BACKUP_KEY) {
  const current = get(storage, SAVE_KEY);
  const next = { ...(current && { [slot]: withExtras(current, storage) }), ...cleanExtras(extras), [SAVE_KEY]: JSON.stringify(state) };   // the save itself last
  const before = [];
  for (const [k, v] of Object.entries(next)) {
    const old = get(storage, k);
    if (put(storage, k, v)) { before.push([k, old]); continue; }
    for (const [b] of before) storage.removeItem(b);   // all out first, so that the old texts fit again
    for (const [b, text] of before) if (text !== null) put(storage, b, text);
    return false;
  }
  return true;
}
