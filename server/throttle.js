/* Login throttle: 8 failures per IP+account inside 15 minutes, then a pause. */
const WINDOW_MS = 15 * 60_000;
const MAX = 8;
const attempts = new Map();

export function throttleCheck(key) {
  const rec = attempts.get(key);
  if (!rec) return false;
  if (Date.now() - rec.first > WINDOW_MS) {
    attempts.delete(key);
    return false;
  }
  return rec.count >= MAX;
}

export function throttleNote(key, failed) {
  if (!failed) {
    attempts.delete(key);
    return;
  }
  const rec = attempts.get(key) || { first: Date.now(), count: 0 };
  rec.count += 1;
  attempts.set(key, rec);
}
