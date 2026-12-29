import { isContested, isVisible } from '../engine/frontline';
import { getActivePirateIncidentForNode } from '../engine/pirates';
import { getVisibleWorldOps } from '../engine/worldOps';
import type { AdminConfig, PilotAccount, PirateIncident, WorldOp } from '../types/game';
import { getWorldOpDaysLeft, isSectorInWorldOp } from '../utils/worldOpDisplay';

export type BaseMapStatusBadgeKind =
  | 'pirate'
  | 'contested'
  | 'underAttack'
  | 'notAdjacent'
  | 'worldOp';

export interface BaseMapStatusBadge {
  kind: BaseMapStatusBadgeKind;
  icon: 'skull' | 'swords' | 'alert' | 'lock' | 'shield';
  labelKey:
    | 'map.statusBadge.pirate'
    | 'map.statusBadge.contested'
    | 'map.statusBadge.underAttack'
    | 'map.statusBadge.notAdjacent'
    | 'map.statusBadge.worldOp';
  pirateIncident?: PirateIncident;
  pirateMonthsLeft?: number;
  attackCountdownMonths?: number;
  worldOp?: WorldOp;
  worldOpDaysLeft?: number;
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

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const sectorOp = getVisibleWorldOps(pilot).find(
    (op) =>
      op.faction === 'hostile' &&
      (op.status === 'countdown' || op.status === 'active') &&
      isSectorInWorldOp(op, sectorId)
  );
  if (sectorOp) {
    badges.push({
      kind: 'worldOp',
      icon: 'shield',
      labelKey: 'map.statusBadge.worldOp',
      worldOp: sectorOp,
      worldOpDaysLeft: getWorldOpDaysLeft(sectorOp, worldDay),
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
