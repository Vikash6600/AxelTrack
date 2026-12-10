import { useSyncExternalStore } from 'react';

let focusedTireId: string | null = null;
const listeners = new Set<() => void>();

export function getFocusedTireId(): string | null {
  return focusedTireId;
}

export function setFocusedTireId(id: string | null): void {
  if (focusedTireId === id) return;
  focusedTireId = id;
  for (const listener of listeners) listener();
}

export function useFocusedTireId(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => focusedTireId,
    () => focusedTireId
  );
}
