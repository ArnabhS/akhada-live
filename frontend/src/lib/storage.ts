const memory = new Map<string, string>();
const listeners = new Set<() => void>();

// Storage can be blocked (private windows, full disk). Keep a copy in memory
// so the app still works for the visit.
export function readSetting(key: string): string | null {
  const kept = memory.get(key);
  if (kept !== undefined) return kept;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string) {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The in-memory copy above is enough for this visit.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeToSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
