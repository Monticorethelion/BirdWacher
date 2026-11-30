// Game clock. All game code must read time through now() so that debug time-skips work.
const KEY = 'porchlight.clockOffset';
let offset = 0;
try { offset = Number(localStorage.getItem(KEY)) || 0; } catch {}
export function now() { return Date.now() + offset; }
/** Debug only: jump the game clock forward by ms (persists across reloads). */
export function skip(ms) {
  offset += ms;
  try { localStorage.setItem(KEY, String(offset)); } catch {}
  return now();
}
