const KEY = "novelle-favorites";
export function getFavorites() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
export function isFavorite(code) { return getFavorites().includes(code); }
export function toggleFavorite(code) {
  const list = getFavorites();
  const next = list.includes(code) ? list.filter((c) => c !== code) : [...list, code];
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("novelle-favorites"));
  return next.includes(code);
}
