import { useEffect, useState } from 'react';

function readStoredValue(storageKey, fallbackValue) {
  if (!storageKey || typeof window === 'undefined') return fallbackValue;

  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return fallbackValue;
    return JSON.parse(raw);
  } catch {
    return fallbackValue;
  }
}

export function buildProjectTabStateKey(projectId, tabName, stateName) {
  return `codeatlas:project:${projectId}:tab:${tabName}:${stateName}`;
}

export function usePersistentState(storageKey, initialValue) {
  const [state, setState] = useState(() =>
    readStoredValue(
      storageKey,
      typeof initialValue === 'function' ? initialValue() : initialValue,
    ),
  );

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;

    try {
      if (state === undefined) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify(state));
      }
    } catch {
      // Ignore storage quota and serialization errors.
    }
  }, [storageKey, state]);

  return [state, setState];
}
