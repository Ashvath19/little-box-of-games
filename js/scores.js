const key = (slug) => `littlebox.best.${slug}`;

export function getBest(slug) {
  try {
    const raw = localStorage.getItem(key(slug));
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null; // storage can be blocked in private windows
  }
}

// Stores the score if it beats the old one. Returns true for a new best.
export function saveBest(game, score) {
  if (!game.better || !Number.isFinite(score)) return false;
  const old = getBest(game.slug);
  const wins = game.better === 'high' ? score > (old ?? 0) : old === null || score < old;
  if (!wins) return false;
  try {
    localStorage.setItem(key(game.slug), String(score));
  } catch {
    return false;
  }
  return true;
}
