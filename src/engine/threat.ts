import { getMapNodes } from '../data/maps';
import type {
  EventModifier,
  GameEvent,
  PilotAccount,
  ThreatAlertConfig,
  ThreatConfig,
} from '../types/game';
import { getSectorFaction } from './frontline';

export interface ResolvedAlertTier {
  level: number;
  shipPct: number;
  gearPlus: number;
}

/**
 * @deprecated Global alert was removed in BR-1; kept only for legacy test compatibility.
 * Counts map nodes whose current faction is 'allied' while their initialFaction is not 'allied'.
 */
export function countCapturedBases(
  pilot?: Pick<PilotAccount, 'baseStates'> | null
): number {
  if (!pilot) return 0;
  let captured = 0;
  for (const node of getMapNodes()) {
    if (node.initialFaction === 'allied') continue;
    if (getSectorFaction(pilot, node.id) === 'allied') {
      captured += 1;
    }
  }
  return captured;
}

/**
 * @deprecated Global alert was removed in BR-1; kept only for legacy test compatibility.
 * Resolves the highest alert tier reached for `captured` bases (0 = none),
 * clamping shipPct and gearPlus to the configured caps.
 */
export function resolveAlertTier(
  alertCfg: ThreatAlertConfig | null | undefined,
  captured: number
): ResolvedAlertTier {
  if (!alertCfg || !Array.isArray(alertCfg.tiers) || alertCfg.tiers.length === 0) {
    return { level: 0, shipPct: 0, gearPlus: 0 };
  }
  const safeCaptured = Number.isFinite(captured) ? Math.max(0, Math.floor(captured)) : 0;
  const sorted = [...alertCfg.tiers].sort((a, b) => a.minBases - b.minBases);

  let matchedIdx = -1;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i].minBases <= safeCaptured) {
      matchedIdx = i;
    }
  }
  if (matchedIdx < 0) {
    return { level: 0, shipPct: 0, gearPlus: 0 };
  }

  const row = sorted[matchedIdx];
  const shipPct = Math.max(
    0,
    Math.min(alertCfg.maxShipPct, Math.round(row.shipPct))
  );
  const gearPlus = Math.max(
    0,
    Math.min(alertCfg.maxGearPlus, Math.round(row.gearPlus))
  );
  return {
    level: matchedIdx + 1,
    shipPct,
    gearPlus,
  };
}

/**
 * @deprecated Global alert was removed in BR-1; kept only for legacy test compatibility.
 * Builds the synthetic global Threat Alert GameEvent for the pilot's captured bases,
 * or returns null when alert is disabled or no alert tier is reached.
 */
export function buildAlertEvent(
  threatCfg: ThreatConfig | null | undefined,
  pilot?: Pick<PilotAccount, 'baseStates'> | null
): GameEvent | null {
  if (!threatCfg?.alert?.enabled) return null;
  const captured = countCapturedBases(pilot);
  const { level, shipPct, gearPlus } = resolveAlertTier(threatCfg.alert, captured);
  if (level <= 0) return null;

  const rewardPct = Math.round((shipPct * threatCfg.alert.rewardSharePct) / 100);
  const modifiers: EventModifier[] = [];
  if (shipPct !== 0) {
    modifiers.push({ target: 'enemyCount', percent: shipPct, side: 'enemy' });
  }
  if (gearPlus !== 0) {
    modifiers.push({ target: 'enemyGear', percent: gearPlus, side: 'enemy' });
  }
  if (rewardPct !== 0) {
    modifiers.push({ target: 'exp', percent: rewardPct, side: 'player' });
    modifiers.push({ target: 'credits', percent: rewardPct, side: 'player' });
  }

  return {
    id: `sys_threat_alert_t${level}`,
    nameVi: `Cảnh giác mức ${level}`,
    nameEn: `Alert level ${level}`,
    descriptionVi: `Địch tăng cường vì phe ta đã chiếm ${captured} căn cứ`,
    descriptionEn: `Enemy reinforces because our side captured ${captured} base(s)`,
    iconId: 'EV12',
    enabled: true,
    modifiers,
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 100,
  };
}

/**
 * Applies percentage ship-count modifier with optional min-+1 guarantee and 1..ceiling clamp.
 */
export function applyEnemyCountBonus(
  size: number,
  pct: number,
  ceiling: number,
  minPlusOne: boolean
): number {
  const safeSize = Number.isFinite(size) ? Math.max(1, Math.round(size)) : 1;
  const safePct = Number.isFinite(pct) ? pct : 0;
  const safeCeiling = Number.isFinite(ceiling)
    ? Math.max(1, Math.floor(ceiling))
    : safeSize;

  let next = Math.round(safeSize * (1 + safePct / 100));
  if (safePct > 0 && minPlusOne && next <= safeSize) {
    next = safeSize + 1;
  }
  return Math.max(1, Math.min(safeCeiling, next));
}

/**
 * Applies flat GEAR level bonus clamped to >= 1.
 */
export function applyEnemyGearBonus(level: number, plus: number): number {
  const safeLevel = Number.isFinite(level) ? Math.round(level) : 1;
  const safePlus = Number.isFinite(plus) ? Math.round(plus) : 0;
  return Math.max(1, safeLevel + safePlus);
}
