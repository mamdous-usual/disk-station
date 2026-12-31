// Settings persistence. Storage can be blocked, so every call is guarded.
const KEY = 'disk-station:v1';

export function loadSettings() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch { /* the app works without persistence */ }
}
