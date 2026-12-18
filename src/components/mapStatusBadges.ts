import { isContested, isVisible } from '../engine/frontline';
import { getActivePirateIncidentForNode } from '../engine/pirates';
import type { AdminConfig, PilotAccount, PirateIncident } from '../types/game';

export type BaseMapStatusBadgeKind =
  | 'pirate'
  | 'contested'
  | 'underAttack'
  | 'notAdjacent';

export interface BaseMapStatusBadge {
  kind: BaseMapStatusBadgeKind;
  icon: 'skull' | 'swords' | 'alert' | 'lock';
  labelKey:
    | 'map.statusBadge.pirate'
    | 'map.statusBadge.contested'
    | 'map.statusBadge.underAttack'
    | 'map.statusBadge.notAdjacent';
  pirateIncident?: PirateIncident;
  pirateMonthsLeft?: number;
  attackCountdownMonths?: number;
}

export function getBaseMapStatusBadges(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Pick<AdminConfig, 'pirates'> | null
): BaseMapStatusBadge[] {
  if (!isVisible(pilot, sectorId)) {
    return [];
  }

  const baseState = pilot.baseStates?.[sectorId];
  const faction = baseState?.faction ?? 'neutral';
  const contested = faction !== 'allied' && isContested(pilot, sectorId);
  const notAdjacent = faction !== 'allied' && !contested;
  const pirateIncident = getActivePirateIncidentForNode(
    pilot,
    sectorId,
    adminConfig?.pirates
  );

  const badges: BaseMapStatusBadge[] = [];

  if (pirateIncident) {
    badges.push({
      kind: 'pirate',
      icon: 'skull',
      labelKey: 'map.statusBadge.pirate',
      pirateIncident,
      pirateMonthsLeft: Math.max(
        1,
        pirateIncident.expiresMonth - (pilot.campaignMonth ?? 0)
      ),
    });
  }

  if (contested) {
    badges.push({
      kind: 'contested',
      icon: 'swords',
      labelKey: 'map.statusBadge.contested',
    });
  }

  if (baseState?.underAttack) {
    badges.push({
      kind: 'underAttack',
      icon: 'alert',
      labelKey: 'map.statusBadge.underAttack',
      attackCountdownMonths: Math.max(
        0,
        Math.round(baseState.attackCountdownMonths ?? 0)
      ),
    });
  }

  if (notAdjacent) {
    badges.push({
      kind: 'notAdjacent',
      icon: 'lock',
      labelKey: 'map.statusBadge.notAdjacent',
    });
  }

  return badges;
}
