import { useSyncExternalStore } from 'react';

/** How much of a menu is on screen. Kept in this browser only. */
export type MenuMode = 'full' | 'mini' | 'hidden';
export type MenuId = 'side' | 'top';

const MODES: readonly MenuMode[] = ['full', 'mini', 'hidden'];
const key = (menu: MenuId) => `dreamAce.menu.${menu}.v1`;
const modes: Partial<Record<MenuId, MenuMode>> = {};
const listeners = new Set<() => void>();

function read(menu: MenuId): MenuMode {
  if (!modes[menu]) {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(key(menu));
    } catch {
      // Private mode: starts with the full menu
    }
    modes[menu] = MODES.find((m) => m === saved) ?? 'full';
  }
  return modes[menu];
}

export function setMenuMode(menu: MenuId, mode: MenuMode): void {
  modes[menu] = mode;
  try {
    window.localStorage.setItem(key(menu), mode);
  } catch {
    // Private mode: lasts until the page is reloaded
  }
  listeners.forEach((fn) => fn());
}

export function useMenuMode(menu: MenuId): MenuMode {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => read(menu)
  );
}
