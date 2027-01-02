import { useSyncExternalStore } from 'react';

const KEY = 'dreamAce.mapFx.v1';
const listeners = new Set<() => void>();

const read = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
};

export function setMapFxEnabled(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Private mode: the switch then only lasts until the page is reloaded
  }
  listeners.forEach((fn) => fn());
}

export function useMapFxEnabled(): boolean {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, read);
}

/** False where there is nothing to draw on (tests, very old browsers). */
export const canDrawMapFx = () => typeof CanvasRenderingContext2D !== 'undefined';
