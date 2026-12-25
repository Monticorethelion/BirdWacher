// Holiday preview: Settings can show the porch dressed for any holiday at any time of day, right away, without
// changing the clock or the save (Monti wanted to see Christmas Eve's Santa after the night had passed).
// It is scenery only (the view, the porch and its decorations, Santa); the birds keep the real time. Never saved:
// it lasts until the player taps "Done" on the porch or the app restarts.
//   getPreview() -> null | { holiday, timeOfDay, santa }
//   setPreview(p) -> sets it (null ends it) and tells the porch (window event 'porchlight:preview')
let cur = null;
export function getPreview() { return cur; }
export function setPreview(p) {
  cur = p ? { holiday: p.holiday || null, timeOfDay: p.timeOfDay || 'day', santa: !!p.santa } : null;
  try { window.dispatchEvent(new Event('porchlight:preview')); } catch {}
  return cur;
}
