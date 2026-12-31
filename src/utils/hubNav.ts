import { useEffect, useState } from 'react';
import { sanitizeBaseLifeConfig } from '../engine/baseLifeConfig';
import {
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../engine/fleets';
import { sanitizeNationConfig } from '../engine/nationConfig';
import type { AdminConfig, BaseTab } from '../types/game';

export type HubId = 'map' | 'aircraft' | 'logistics' | 'command';
export type NavGroupId = 'aircraft' | 'logistics' | 'command';
export type MenuMode = 'full' | 'mini' | 'hidden';
export type NavBreakpointBucket = 'tablet' | 'desktop';

export type NavMenuEntry =
  | {
      kind: 'item';
      id: BaseTab;
      labelKey:
        | 'hub.map'
        | 'sidebar.library';
    }
  | {
      kind: 'group';
      id: NavGroupId;
      labelKey: 'hub.aircraft' | 'hub.logistics' | 'hub.command';
      children: readonly {
        id: BaseTab;
        labelKey:
          | 'hub.tab.gear'
          | 'hub.tab.garage'
          | 'hub.tab.skill'
          | 'sidebar.shop'
          | 'hub.tab.warehouse'
          | 'sidebar.command'
          | 'sidebar.fleets';
      }[];
    };

export const NAV_MENU_ENTRIES: readonly NavMenuEntry[] = [
  { kind: 'item', id: 'map', labelKey: 'hub.map' },
  {
    kind: 'group',
    id: 'aircraft',
    labelKey: 'hub.aircraft',
    children: [
      { id: 'gear', labelKey: 'hub.tab.gear' },
      { id: 'garage', labelKey: 'hub.tab.garage' },
      { id: 'skill', labelKey: 'hub.tab.skill' },
    ],
  },
  {
    kind: 'group',
    id: 'logistics',
    labelKey: 'hub.logistics',
    children: [
      { id: 'shop', labelKey: 'sidebar.shop' },
      { id: 'warehouse', labelKey: 'hub.tab.warehouse' },
    ],
  },
  {
    kind: 'group',
    id: 'command',
    labelKey: 'hub.command',
    children: [
      { id: 'command', labelKey: 'sidebar.command' },
      { id: 'fleets', labelKey: 'sidebar.fleets' },
    ],
  },
  { kind: 'item', id: 'library', labelKey: 'sidebar.library' },
];

export const HUB_ORDER: readonly HubId[] = [
  'map',
  'aircraft',
  'logistics',
  'command',
];

export const HUB_TABS: Record<HubId, readonly BaseTab[]> = {
  map: ['map'],
  aircraft: ['gear', 'garage', 'skill'],
  logistics: ['shop', 'warehouse'],
  command: ['command', 'fleets'],
};

export const NAV_LAYOUT_STORAGE_KEY = 'dreamAce.navLayout.v1';

export interface NavLayoutBucketPrefs {
  sidebarMode: MenuMode;
  topBarMode: MenuMode;
  collapsedGroups: Partial<Record<NavGroupId, boolean>>;
}

export interface NavLayoutPrefs {
  tablet: NavLayoutBucketPrefs;
  desktop: NavLayoutBucketPrefs;
}

export const DEFAULT_NAV_LAYOUT_PREFS: NavLayoutPrefs = {
  tablet: { sidebarMode: 'mini', topBarMode: 'full', collapsedGroups: {} },
  desktop: { sidebarMode: 'full', topBarMode: 'full', collapsedGroups: {} },
};

const VALID_MENU_MODES: readonly MenuMode[] = ['full', 'mini', 'hidden'];
const VALID_GROUP_IDS: readonly NavGroupId[] = [
  'aircraft',
  'logistics',
  'command',
];

function sanitizeMenuMode(value: unknown, fallback: MenuMode): MenuMode {
  return typeof value === 'string' &&
    (VALID_MENU_MODES as readonly string[]).includes(value)
    ? (value as MenuMode)
    : fallback;
}

function sanitizeCollapsedGroups(
  value: unknown
): Partial<Record<NavGroupId, boolean>> {
  const out: Partial<Record<NavGroupId, boolean>> = {};
  if (!value || typeof value !== 'object') return out;
  const raw = value as Record<string, unknown>;
  for (const id of VALID_GROUP_IDS) {
    if (raw[id] === true) out[id] = true;
  }
  return out;
}

function sanitizeBucketPrefs(
  value: unknown,
  fallback: NavLayoutBucketPrefs
): NavLayoutBucketPrefs {
  if (!value || typeof value !== 'object') {
    return {
      sidebarMode: fallback.sidebarMode,
      topBarMode: fallback.topBarMode,
      collapsedGroups: {},
    };
  }
  const raw = value as Record<string, unknown>;
  return {
    sidebarMode: sanitizeMenuMode(raw.sidebarMode, fallback.sidebarMode),
    topBarMode: sanitizeMenuMode(raw.topBarMode, fallback.topBarMode),
    collapsedGroups: sanitizeCollapsedGroups(raw.collapsedGroups),
  };
}

export function sanitizeNavLayoutPrefs(value: unknown): NavLayoutPrefs {
  if (!value || typeof value !== 'object') {
    return {
      tablet: { ...DEFAULT_NAV_LAYOUT_PREFS.tablet, collapsedGroups: {} },
      desktop: { ...DEFAULT_NAV_LAYOUT_PREFS.desktop, collapsedGroups: {} },
    };
  }
  const raw = value as Record<string, unknown>;
  return {
    tablet: sanitizeBucketPrefs(raw.tablet, DEFAULT_NAV_LAYOUT_PREFS.tablet),
    desktop: sanitizeBucketPrefs(raw.desktop, DEFAULT_NAV_LAYOUT_PREFS.desktop),
  };
}

export function getNavBucketForWidth(width: number): NavBreakpointBucket {
  return width >= 1024 ? 'desktop' : 'tablet';
}

export function getNextMenuMode(mode: MenuMode): MenuMode {
  if (mode === 'full') return 'mini';
  if (mode === 'mini') return 'hidden';
  return 'full';
}

export function readNavLayoutPrefs(): NavLayoutPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sanitizeNavLayoutPrefs(null);
    }
    const raw = window.localStorage.getItem(NAV_LAYOUT_STORAGE_KEY);
    if (!raw) return sanitizeNavLayoutPrefs(null);
    return sanitizeNavLayoutPrefs(JSON.parse(raw));
  } catch {
    return sanitizeNavLayoutPrefs(null);
  }
}

const navLayoutListeners = new Set<() => void>();

function notifyNavLayoutListeners(): void {
  for (const listener of navLayoutListeners) listener();
}

export function writeNavLayoutPrefs(prefs: NavLayoutPrefs): void {
  const clean = sanitizeNavLayoutPrefs(prefs);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        NAV_LAYOUT_STORAGE_KEY,
        JSON.stringify(clean)
      );
    }
  } catch {
    // ignore storage errors
  }
  notifyNavLayoutListeners();
}

export function updateNavLayoutBucket(
  bucket: NavBreakpointBucket,
  updater: (prev: NavLayoutBucketPrefs) => NavLayoutBucketPrefs
): NavLayoutPrefs {
  const current = readNavLayoutPrefs();
  const next: NavLayoutPrefs = {
    ...current,
    [bucket]: sanitizeBucketPrefs(
      updater(current[bucket]),
      DEFAULT_NAV_LAYOUT_PREFS[bucket]
    ),
  };
  writeNavLayoutPrefs(next);
  return next;
}

export function useNavLayoutPrefs(): {
  prefs: NavLayoutPrefs;
  bucket: NavBreakpointBucket;
  bucketPrefs: NavLayoutBucketPrefs;
  setSidebarMode: (mode: MenuMode) => void;
  setTopBarMode: (mode: MenuMode) => void;
  cycleSidebarMode: () => void;
  cycleTopBarMode: () => void;
  toggleGroupCollapsed: (groupId: NavGroupId) => void;
} {
  const [prefs, setPrefs] = useState<NavLayoutPrefs>(() =>
    readNavLayoutPrefs()
  );
  const bucket = useNavBreakpointBucket();

  useEffect(() => {
    const sync = () => setPrefs(readNavLayoutPrefs());
    navLayoutListeners.add(sync);
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === NAV_LAYOUT_STORAGE_KEY) sync();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
    }
    return () => {
      navLayoutListeners.delete(sync);
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', onStorage);
      }
    };
  }, []);

  const bucketPrefs = prefs[bucket];

  return {
    prefs,
    bucket,
    bucketPrefs,
    setSidebarMode: (mode) =>
      updateNavLayoutBucket(bucket, (prev) => ({ ...prev, sidebarMode: mode })),
    setTopBarMode: (mode) =>
      updateNavLayoutBucket(bucket, (prev) => ({ ...prev, topBarMode: mode })),
    cycleSidebarMode: () =>
      updateNavLayoutBucket(bucket, (prev) => ({
        ...prev,
        sidebarMode: getNextMenuMode(prev.sidebarMode),
      })),
    cycleTopBarMode: () =>
      updateNavLayoutBucket(bucket, (prev) => ({
        ...prev,
        topBarMode: getNextMenuMode(prev.topBarMode),
      })),
    toggleGroupCollapsed: (groupId) =>
      updateNavLayoutBucket(bucket, (prev) => {
        const nextCollapsed = { ...prev.collapsedGroups };
        if (nextCollapsed[groupId]) {
          delete nextCollapsed[groupId];
        } else {
          nextCollapsed[groupId] = true;
        }
        return { ...prev, collapsedGroups: nextCollapsed };
      }),
  };
}

export function useNavBreakpointBucket(): NavBreakpointBucket {
  const [bucket, setBucket] = useState<NavBreakpointBucket>(() => {
    if (typeof window === 'undefined') return 'desktop';
    return getNavBucketForWidth(window.innerWidth);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setBucket(getNavBucketForWidth(window.innerWidth));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return bucket;
}

export function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(pointer: coarse)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = () => setIsTouch(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  return isTouch;
}

export const TOP_HUD_LEAVE_BATTLE_EVENT = 'dreamace:request-leave-battle';

export function requestTopHudLeaveBattle(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TOP_HUD_LEAVE_BATTLE_EVENT));
}

export function isCommandTabVisible(
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  if (lifeCfg.switches.economy) return true;
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  return Object.values(nationCfg.switches).some(Boolean);
}

export function isFleetsTabVisible(
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  return (
    fleetsCfg.switchOn ||
    sanitizeCommanderFleetsConfig(fleetsCfg.commander).switchOn
  );
}

export function getHubForTab(tab: BaseTab): HubId | null {
  for (const hubId of HUB_ORDER) {
    if (HUB_TABS[hubId].includes(tab)) {
      return hubId;
    }
  }
  return null;
}

export function getVisibleTabsForHub(
  hubId: HubId,
  adminConfig?: Partial<AdminConfig> | null
): BaseTab[] {
  const tabs = HUB_TABS[hubId];
  if (hubId !== 'command') return [...tabs];
  const out: BaseTab[] = [];
  if (isCommandTabVisible(adminConfig)) out.push('command');
  if (isFleetsTabVisible(adminConfig)) out.push('fleets');
  return out;
}

export function getVisibleNavEntries(
  adminConfig?: Partial<AdminConfig> | null
): NavMenuEntry[] {
  const out: NavMenuEntry[] = [];
  for (const entry of NAV_MENU_ENTRIES) {
    if (entry.kind === 'item') {
      out.push(entry);
      continue;
    }
    const visibleTabs = new Set(getVisibleTabsForHub(entry.id, adminConfig));
    const children = entry.children.filter((c) => visibleTabs.has(c.id));
    if (children.length > 0) {
      out.push({ ...entry, children });
    }
  }
  return out;
}

export function getVisibleHubs(
  adminConfig?: Partial<AdminConfig> | null
): HubId[] {
  return HUB_ORDER.filter(
    (hubId) => getVisibleTabsForHub(hubId, adminConfig).length > 0
  );
}

export function resolveHubTargetTab(
  hubId: HubId,
  hubLastTab: Partial<Record<HubId, BaseTab>> | undefined,
  adminConfig?: Partial<AdminConfig> | null
): BaseTab | null {
  const visible = getVisibleTabsForHub(hubId, adminConfig);
  if (visible.length === 0) return null;
  const last = hubLastTab?.[hubId];
  if (last && visible.includes(last)) {
    return last;
  }
  return visible[0];
}
