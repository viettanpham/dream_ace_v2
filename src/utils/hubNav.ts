import { sanitizeBaseLifeConfig } from '../engine/baseLifeConfig';
import {
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
} from '../engine/fleets';
import { sanitizeNationConfig } from '../engine/nationConfig';
import type { AdminConfig, BaseTab } from '../types/game';

export type HubId = 'map' | 'aircraft' | 'logistics' | 'command';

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
    fleetsCfg.switchOn &&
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
