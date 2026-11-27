export const SIZE = { min: 16, max: 32, initial: 20 };
export const KEYS = {
  theme: 'onlinebiblia-theme',
  size: 'onlinebiblia-font-size',
  shortcuts: 'onlinebiblia-shortcuts',
};
export const THEME_COLORS = { dark: '#12100d', light: '#f8f4eb' };

/** Valores que o armazenamento recusou: valem só durante a visita. */
const memory = new Map();

function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function clampSize(value) {
  const size = Math.round(Number(value));
  if (!Number.isFinite(size) || size <= 0) return SIZE.initial;
  return Math.min(SIZE.max, Math.max(SIZE.min, size));
}

export function readPrefs(storage = defaultStorage()) {
  const get = (key) => {
    if (memory.has(key)) return memory.get(key);
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  return {
    theme: get(KEYS.theme) === 'light' ? 'light' : 'dark',
    size: clampSize(get(KEYS.size)),
    shortcuts: get(KEYS.shortcuts) !== 'off',
  };
}

export function savePref(key, value, storage = defaultStorage()) {
  const name = KEYS[key];
  try {
    storage.setItem(name, String(value));
    memory.delete(name);
  } catch {
    memory.set(name, String(value));
  }
}

export function applyPrefs(doc, prefs) {
  const root = doc.documentElement;
  root.dataset.theme = prefs.theme;
  root.style.setProperty('--reading-size', `${prefs.size}px`);
  doc.querySelector('meta[data-theme-color]')?.setAttribute('content', THEME_COLORS[prefs.theme]);
}
