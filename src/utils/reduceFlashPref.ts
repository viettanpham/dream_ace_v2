import { useEffect, useState } from 'react';

export const REDUCE_FLASH_STORAGE_KEY = 'dreamAce.reduceFlash.v1';
export const REDUCE_FLASH_PHONE_BREAKPOINT_PX = 640;

const reduceFlashListeners = new Set<() => void>();

export function getDefaultReduceFlash(width?: number): boolean {
  const effectiveWidth =
    typeof width === 'number' && Number.isFinite(width)
      ? width
      : typeof window !== 'undefined' && Number.isFinite(window.innerWidth)
      ? window.innerWidth
      : REDUCE_FLASH_PHONE_BREAKPOINT_PX + 1;
  return effectiveWidth <= REDUCE_FLASH_PHONE_BREAKPOINT_PX;
}

export function subscribeReduceFlashPref(listener: () => void): () => void {
  reduceFlashListeners.add(listener);
  return () => {
    reduceFlashListeners.delete(listener);
  };
}

function emitReduceFlashChanged(): void {
  reduceFlashListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function readReduceFlashPref(width?: number): boolean {
  const fallback = getDefaultReduceFlash(width);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(REDUCE_FLASH_STORAGE_KEY);
    if (raw === null || raw === '') return fallback;
    const trimmed = raw.trim();
    if (trimmed === 'false' || trimmed === 'off' || trimmed === '0') {
      return false;
    }
    if (trimmed === 'true' || trimmed === 'on' || trimmed === '1') {
      return true;
    }
    const parsed = JSON.parse(trimmed) as unknown;
    if (typeof parsed === 'boolean') return parsed;
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as { enabled?: unknown }).enabled === 'boolean'
    ) {
      return Boolean((parsed as { enabled: boolean }).enabled);
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function writeReduceFlashPref(enabled: boolean): boolean {
  const next = Boolean(enabled);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        REDUCE_FLASH_STORAGE_KEY,
        JSON.stringify(next)
      );
    } catch {
      // Ignore storage quota/privacy errors
    }
  }
  emitReduceFlashChanged();
  return next;
}

export function useReduceFlashPref(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(() => readReduceFlashPref());

  useEffect(() => {
    const sync = () => setEnabled(readReduceFlashPref());
    const unsub = subscribeReduceFlashPref(sync);
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === REDUCE_FLASH_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const update = (next: boolean) => {
    const saved = writeReduceFlashPref(next);
    setEnabled(saved);
  };

  return [enabled, update];
}
