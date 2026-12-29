import { useCallback, useEffect, useState } from 'react';

export const UI_THEMES = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'amoled', label: 'AMOLED' },
];

export const UI_STYLES = [
  { id: 'obsidian', label: 'Studio Obsidian' },
  { id: 'console', label: 'Hardware Console' },
];

const THEME_STORAGE_KEY = 'kgjl.uiTheme';
const STYLE_STORAGE_KEY = 'kgjl.uiStyle';
const PREFS_EVENT = 'kgjl:ui-prefs-change';

const VALID_THEMES = new Set(UI_THEMES.map((t) => t.id));
const VALID_STYLES = new Set(UI_STYLES.map((s) => s.id));

function safeGet(key, fallback, validSet) {
  try {
    const val = window.localStorage.getItem(key);
    return val && validSet.has(val) ? val : fallback;
  } catch {
    return fallback;
  }
}

function safeSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

export function readUiPreferences() {
  return {
    uiTheme: safeGet(THEME_STORAGE_KEY, 'dark', VALID_THEMES),
    uiStyle: safeGet(STYLE_STORAGE_KEY, 'obsidian', VALID_STYLES),
  };
}

export function applyUiPreferences({ uiTheme, uiStyle }) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (uiTheme && VALID_THEMES.has(uiTheme)) {
    root.dataset.uiTheme = uiTheme;
  }
  if (uiStyle && VALID_STYLES.has(uiStyle)) {
    root.dataset.uiStyle = uiStyle;
  }
}

export function syncUiPreferencesFromServer(uiTheme, uiStyle) {
  let changed = false;
  if (uiTheme && VALID_THEMES.has(uiTheme)) {
    if (safeGet(THEME_STORAGE_KEY, 'dark', VALID_THEMES) !== uiTheme) {
      safeSet(THEME_STORAGE_KEY, uiTheme);
      changed = true;
    }
    applyUiPreferences({ uiTheme });
  }
  if (uiStyle && VALID_STYLES.has(uiStyle)) {
    if (safeGet(STYLE_STORAGE_KEY, 'obsidian', VALID_STYLES) !== uiStyle) {
      safeSet(STYLE_STORAGE_KEY, uiStyle);
      changed = true;
    }
    applyUiPreferences({ uiStyle });
  }
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PREFS_EVENT));
  }
}

export function useOperatorSurface() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.uiSurface = 'operator';
    applyUiPreferences(readUiPreferences());
    return () => {
      delete root.dataset.uiSurface;
      delete root.dataset.uiTheme;
      delete root.dataset.uiStyle;
    };
  }, []);
}

export function useUiPreferences() {
  const [prefs, setPrefs] = useState(readUiPreferences);

  useEffect(() => {
    applyUiPreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    const syncFromStorage = () => {
      setPrefs(readUiPreferences());
    };
    const handleStorage = (e) => {
      if (e.key === THEME_STORAGE_KEY || e.key === STYLE_STORAGE_KEY) {
        syncFromStorage();
      }
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener(PREFS_EVENT, syncFromStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(PREFS_EVENT, syncFromStorage);
    };
  }, []);

  const setUiTheme = useCallback((nextTheme) => {
    if (!VALID_THEMES.has(nextTheme)) return;
    safeSet(THEME_STORAGE_KEY, nextTheme);
    applyUiPreferences({ uiTheme: nextTheme });
    setPrefs((prev) => ({ ...prev, uiTheme: nextTheme }));
    window.dispatchEvent(new Event(PREFS_EVENT));
  }, []);

  const setUiStyle = useCallback((nextStyle) => {
    if (!VALID_STYLES.has(nextStyle)) return;
    safeSet(STYLE_STORAGE_KEY, nextStyle);
    applyUiPreferences({ uiStyle: nextStyle });
    setPrefs((prev) => ({ ...prev, uiStyle: nextStyle }));
    window.dispatchEvent(new Event(PREFS_EVENT));
  }, []);

  return {
    uiTheme: prefs.uiTheme,
    uiStyle: prefs.uiStyle,
    setUiTheme,
    setUiStyle,
  };
}
