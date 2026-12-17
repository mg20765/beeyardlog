// "Did you mean?": spotting a name that is almost one you have used before, such
// as "Pollnation" for "Pollination", so a typing slip can be fixed with one tap.

const clean = (v) => String(v ?? "").trim();
const isNumber = (s) => /^\d+$/.test(s);

// How many single-letter changes (adding, removing or swapping a letter) turn
// one word into the other.
export function editDistance(a, b) {
  const x = String(a);
  const y = String(b);
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[y.length];
}

// The name in `options` that `value` was probably meant to be, or null. Nothing
// is suggested when the name is already right (in any capitals), when it is too
// short to judge, when both are plain numbers (12 is not a slip for 1), or when
// nothing is close.
export function closestMatch(value, options) {
  const typed = clean(value).toLowerCase();
  const names = (options ?? []).map(clean).filter(Boolean);
  if (typed.length < 3) return null;
  if (names.some((n) => n.toLowerCase() === typed)) return null;

  let best = null;
  let bestDistance = Infinity;
  for (const name of names) {
    const lower = name.toLowerCase();
    if (isNumber(typed) && isNumber(lower)) continue;
    const distance = editDistance(typed, lower);
    const allowed = Math.max(1, Math.floor(Math.max(typed.length, lower.length) * 0.25));
    if (distance <= allowed && distance < bestDistance) {
      best = name;
      bestDistance = distance;
    }
  }
  return best;
}
