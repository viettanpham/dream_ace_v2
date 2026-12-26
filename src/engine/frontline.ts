import {
  BATTLE_KIND_RULES,
  checkBattleSource,
} from '../data/battleKinds';
import { getMapLanes, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BattleKind,
  BattleSize,
  PilotAccount,
} from '../types/game';
import { sumEffectRows } from './baseEffects';

export type BattleOptionReasonKey =
  | 'map.reason.notFrontline'
  | 'map.reason.rearBase'
  | 'map.reason.hidden'
  | 'map.reason.sourceInactive';

export interface BattleOption {
  kind: BattleKind;
  allowed: boolean;
  reasonKey?: BattleOptionReasonKey;
  sourceId?: string | null;
  labelKey?: string;
  sizeOverride?: BattleSize;
}

export type FrontlinePilotSlice = Pick<
  PilotAccount,
  'baseStates' | 'unlockedSectorIds'
> &
  Partial<
    Pick<
      PilotAccount,
      'pirateIncidents' | 'campaignMonth' | 'worldClock' | 'storyteller'
    >
  >;

export function getSectorFaction(
  pilot: Pick<PilotAccount, 'baseStates'>,
  id: string
): BaseFaction {
  const runtime = pilot.baseStates?.[id];
  if (runtime?.faction) return runtime.faction;
  const def = getMapNodeById(id);
  return def?.initialFaction ?? 'hostile';
}

function isEnemyOrNeutral(faction: BaseFaction): boolean {
  return faction === 'hostile' || faction === 'neutral';
}

/**
 * Returns adjacent sector IDs from active map lanes in both directions (deduplicated).
 */
export function neighbours(id: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const lane of getMapLanes()) {
    if (lane.from === id && !seen.has(lane.to)) {
      seen.add(lane.to);
      result.push(lane.to);
    } else if (lane.to === id && !seen.has(lane.from)) {
      seen.add(lane.from);
      result.push(lane.from);
    }
  }
  return result;
}

/**
 * Contested enemy/neutral node: hostile or neutral AND at least 1 neighbour is allied (any status).
 */
export function isContested(
  pilot: Pick<PilotAccount, 'baseStates'>,
  id: string
): boolean {
  const faction = getSectorFaction(pilot, id);
  if (!isEnemyOrNeutral(faction)) return false;
  return neighbours(id).some((nid) => getSectorFaction(pilot, nid) === 'allied');
}

/**
 * Allied frontline node: allied AND at least 1 neighbour is hostile or neutral.
 */
export function isAlliedFrontline(
  pilot: Pick<PilotAccount, 'baseStates'>,
  id: string
): boolean {
  if (getSectorFaction(pilot, id) !== 'allied') return false;
  return neighbours(id).some((nid) =>
    isEnemyOrNeutral(getSectorFaction(pilot, nid))
  );
}

/**
 * Hostile frontline node: hostile AND at least 1 neighbour is allied or neutral.
 */
export function isHostileFrontline(
  pilot: Pick<PilotAccount, 'baseStates'>,
  id: string
): boolean {
  if (getSectorFaction(pilot, id) !== 'hostile') return false;
  return neighbours(id).some((nid) => getSectorFaction(pilot, nid) !== 'hostile');
}

/**
 * Frontline check for a warring faction ('allied' or 'hostile').
 */
export function isFrontlineForFaction(
  pilot: Pick<PilotAccount, 'baseStates'>,
  id: string,
  faction: 'allied' | 'hostile'
): boolean {
  return faction === 'allied'
    ? isAlliedFrontline(pilot, id)
    : isHostileFrontline(pilot, id);
}

function getAlliedIntelExtra(
  pilot: Pick<PilotAccount, 'baseStates'>,
  id: string
): { intelRangePlus: number; revealHidden: number } {
  const rows = pilot.baseStates?.[id]?.life?.effectRows;
  if (!rows || rows.length === 0) {
    return { intelRangePlus: 0, revealHidden: 0 };
  }
  const active = sumEffectRows(rows).active;
  const rawRange = active.intelRangePlus ?? 0;
  const intelRangePlus =
    Number.isFinite(rawRange) && rawRange >= 1 ? Math.floor(rawRange) : 0;
  const rawReveal = active.revealHidden ?? 0;
  const revealHidden = Number.isFinite(rawReveal) ? rawReveal : 0;
  return { intelRangePlus, revealHidden };
}

/**
 * P2-5: BFS hop distances from `startId` across the sector link graph.
 * Returns Map<sectorId, hops> with startId -> 0.
 */
export function getHopsMapFrom(
  startId: string,
  maxHops = Number.POSITIVE_INFINITY
): Map<string, number> {
  const dist = new Map<string, number>();
  if (!startId) return dist;
  dist.set(startId, 0);
  if (maxHops <= 0) return dist;
  const queue: string[] = [startId];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const d = dist.get(curr) ?? 0;
    if (d >= maxHops) continue;
    for (const nb of neighbours(curr)) {
      if (!dist.has(nb)) {
        dist.set(nb, d + 1);
        queue.push(nb);
      }
    }
  }
  return dist;
}

/**
 * P2-5: Shortest hop distance between two sector IDs (0 if equal, Infinity if unreachable).
 */
export function getHopDistance(fromId: string, toId: string): number {
  if (!fromId || !toId) return Number.POSITIVE_INFINITY;
  if (fromId === toId) return 0;
  const dist = getHopsMapFrom(fromId);
  return dist.get(toId) ?? Number.POSITIVE_INFINITY;
}

function nodesWithinHops(startId: string, maxHops: number): Set<string> {
  return new Set(getHopsMapFrom(startId, maxHops).keys());
}

function computeIntelExtendedVisibleSet(
  pilot: Pick<PilotAccount, 'baseStates'>
): Set<string> {
  const out = new Set<string>();
  const baseStates = pilot.baseStates;
  if (!baseStates) return out;
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== 'allied') continue;
    const { intelRangePlus } = getAlliedIntelExtra(pilot, node.id);
    if (intelRangePlus < 1) continue;
    for (const reachable of nodesWithinHops(node.id, 1 + intelRangePlus)) {
      out.add(reachable);
    }
  }
  return out;
}

/**
 * Returns the set of sector IDs covered by any allied base with `revealHidden >= 1`
 * within its intel range (`1 + intelRangePlus` hops), revealing `hiddenFromIntel` hostiles.
 */
export function getRevealedHiddenNodeIds(
  pilot: Pick<PilotAccount, 'baseStates'>
): Set<string> {
  const out = new Set<string>();
  const baseStates = pilot.baseStates;
  if (!baseStates) return out;
  for (const node of getMapNodes()) {
    if (getSectorFaction(pilot, node.id) !== 'allied') continue;
    const { intelRangePlus, revealHidden } = getAlliedIntelExtra(
      pilot,
      node.id
    );
    if (revealHidden < 1) continue;
    for (const reachable of nodesWithinHops(node.id, 1 + intelRangePlus)) {
      out.add(reachable);
    }
  }
  return out;
}

/**
 * True when any allied base with `revealHidden >= 1` covers `targetId` within its intel range.
 */
export function isHiddenIntelRevealed(
  pilot: Pick<PilotAccount, 'baseStates'>,
  targetId: string
): boolean {
  return getRevealedHiddenNodeIds(pilot).has(targetId);
}

function hasActiveTimedIntel(pilot: FrontlinePilotSlice, id: string): boolean {
  const life = pilot.baseStates?.[id]?.life;
  if (!life) return false;
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const intelUntil = life.intelUntil;
  if (
    typeof intelUntil === 'number' &&
    Number.isFinite(intelUntil) &&
    intelUntil >= worldDay
  ) {
    return true;
  }
  const intelLv2Until = life.intelLv2Until;
  if (
    typeof intelLv2Until === 'number' &&
    Number.isFinite(intelLv2Until) &&
    intelLv2Until >= worldDay
  ) {
    return true;
  }
  return false;
}

/**
 * Fog-of-war / node visibility:
 * allied OR neighbour of an allied node OR explicitly listed in pilot.unlockedSectorIds
 * OR within `1 + intelRangePlus` hops of an allied base with `intelRangePlus >= 1`
 * OR active timed intel (`life.intelUntil` / `life.intelLv2Until` >= worldDay).
 */
export function isVisible(pilot: FrontlinePilotSlice, id: string): boolean {
  if (getSectorFaction(pilot, id) === 'allied') return true;
  if (neighbours(id).some((nid) => getSectorFaction(pilot, nid) === 'allied')) {
    return true;
  }
  if (hasActiveTimedIntel(pilot, id)) {
    return true;
  }
  if (
    Array.isArray(pilot.unlockedSectorIds) &&
    pilot.unlockedSectorIds.includes(id)
  ) {
    return true;
  }
  return computeIntelExtendedVisibleSet(pilot).has(id);
}

/**
 * Returns all sector IDs currently visible to the player.
 */
export function visibleNodeIds(pilot: FrontlinePilotSlice): string[] {
  const extended = computeIntelExtendedVisibleSet(pilot);
  const unlocked = Array.isArray(pilot.unlockedSectorIds)
    ? new Set(pilot.unlockedSectorIds)
    : null;
  return getMapNodes()
    .filter((sec) => {
      if (getSectorFaction(pilot, sec.id) === 'allied') return true;
      if (
        neighbours(sec.id).some(
          (nid) => getSectorFaction(pilot, nid) === 'allied'
        )
      ) {
        return true;
      }
      if (hasActiveTimedIntel(pilot, sec.id)) return true;
      if (unlocked?.has(sec.id)) return true;
      return extended.has(sec.id);
    })
    .map((sec) => sec.id);
}

/**
 * Cumulative visibility history: appends every currently visible node without ever removing existing entries.
 */
export function mergeVisibleUnlockedSectors(
  pilot: FrontlinePilotSlice
): string[] {
  const existing = Array.isArray(pilot.unlockedSectorIds)
    ? pilot.unlockedSectorIds
    : [];
  return Array.from(new Set([...existing, ...visibleNodeIds(pilot)]));
}

/**
 * True when no hostile or neutral node remains anywhere on the map.
 */
export function noEnemyLeft(pilot: Pick<PilotAccount, 'baseStates'>): boolean {
  return getMapNodes().every(
    (sec) => getSectorFaction(pilot, sec.id) === 'allied'
  );
}

/**
 * Computes available / blocked battle actions for a map node.
 */
export function getBattleOptions(
  pilot: FrontlinePilotSlice,
  id: string,
  adminConfig?: Partial<
    Pick<AdminConfig, 'ignoreFrontline' | 'pirates' | 'baseLife'>
  > | null
): BattleOption[] {
  const ignoreFrontline = Boolean(adminConfig?.ignoreFrontline);
  const piratesEnabled =
    adminConfig?.pirates !== undefined
      ? Boolean(adminConfig.pirates.enabled)
      : true;
  const visible = isVisible(pilot, id);

  if (!visible) {
    return [
      {
        kind: 'assault',
        allowed: false,
        reasonKey: 'map.reason.hidden',
      },
    ];
  }

  const currentMonth =
    typeof pilot.campaignMonth === 'number' && Number.isFinite(pilot.campaignMonth)
      ? Math.floor(pilot.campaignMonth)
      : null;
  const activePirateIncident =
    piratesEnabled && Array.isArray(pilot.pirateIncidents)
      ? pilot.pirateIncidents.find(
          (inc) =>
            inc.nodeId === id &&
            (currentMonth === null || inc.expiresMonth > currentMonth)
        ) ?? null
      : null;

  const faction = getSectorFaction(pilot, id);
  const runtime = pilot.baseStates?.[id];

  if (isEnemyOrNeutral(faction)) {
    const inAlliedOffensiveArea =
      faction === 'hostile' &&
      Boolean(
        pilot.storyteller?.byFaction?.allied?.ops?.some(
          (op) =>
            op.status === 'active' &&
            op.kind === 'tong_tan_cong' &&
            Array.isArray(op.areaIds) &&
            op.areaIds.includes(id)
        )
      );
    const enemyOptions: BattleOption[] =
      isContested(pilot, id) || ignoreFrontline || inAlliedOffensiveArea
        ? [{ kind: 'assault', allowed: true }]
        : [
            {
              kind: 'assault',
              allowed: false,
              reasonKey: 'map.reason.notFrontline',
            },
          ];
    if (activePirateIncident) {
      enemyOptions.push({
        kind: 'event',
        allowed: true,
        sourceId: activePirateIncident.id,
        labelKey: 'map.battle.pirates',
        sizeOverride: activePirateIncident.size,
      });
    }
    return enemyOptions;
  }

  // Allied node
  const options: BattleOption[] = [];
  if (runtime?.underAttack) {
    options.push({ kind: 'defend', allowed: true });
  }

  if (isAlliedFrontline(pilot, id) || noEnemyLeft(pilot) || ignoreFrontline) {
    options.push({ kind: 'patrol', allowed: true });
  } else {
    options.push({
      kind: 'patrol',
      allowed: false,
      reasonKey: 'map.reason.rearBase',
    });
  }

  if (activePirateIncident) {
    options.push({
      kind: 'event',
      allowed: true,
      sourceId: activePirateIncident.id,
      labelKey: 'map.battle.pirates',
      sizeOverride: activePirateIncident.size,
    });
  }

  const baseMissionsEnabled = Boolean(adminConfig?.baseLife?.switches?.missions);
  const nodeMissions = runtime?.life?.missions;
  if (baseMissionsEnabled && Array.isArray(nodeMissions)) {
    const currentDay =
      typeof pilot.worldClock?.worldDay === 'number' &&
      Number.isFinite(pilot.worldClock.worldDay)
        ? Math.floor(pilot.worldClock.worldDay)
        : null;
    for (const mission of nodeMissions) {
      if (mission.kind === 'trinh_sat') continue;
      if (currentDay !== null && mission.expiresDay <= currentDay) continue;
      options.push({
        kind: 'mission',
        allowed: true,
        sourceId: mission.id,
        ...(mission.size !== undefined ? { sizeOverride: mission.size } : {}),
      });
    }
  }

  return options;
}

const DEFAULT_BATTLE_PRIORITY: readonly BattleKind[] = [
  'defend',
  'assault',
  'patrol',
];

/**
 * Picks the highest-priority allowed option: defend > assault > patrol (or null if none allowed).
 */
export function pickDefaultBattle(
  options: readonly BattleOption[]
): BattleKind | null {
  for (const kind of DEFAULT_BATTLE_PRIORITY) {
    const match = options.find((opt) => opt.kind === kind && opt.allowed);
    if (match) return match.kind;
  }
  return null;
}

export interface BattleLaunchValidation {
  allowed: boolean;
  kind: BattleKind;
  sourceId: string | null;
  reasonKey?: BattleOptionReasonKey;
  sizeOverride?: BattleSize | null;
  rewardMult?: number;
}

/**
 * Validates whether a specific BattleKind (+ optional sourceId) can launch at `nodeId`.
 */
export function validateBattleLaunch(
  pilot: PilotAccount,
  nodeId: string,
  kind: BattleKind,
  sourceId: string | null = null,
  adminConfig?: Partial<
    Pick<AdminConfig, 'ignoreFrontline' | 'pirates' | 'baseLife'>
  > | null
): BattleLaunchValidation {
  const rule = BATTLE_KIND_RULES[kind];

  if (rule.needsVisible && !isVisible(pilot, nodeId)) {
    return {
      allowed: false,
      kind,
      sourceId,
      reasonKey: 'map.reason.hidden',
    };
  }

  if (rule.requiresSource) {
    const status = checkBattleSource(kind, pilot, sourceId, nodeId);
    if (!status.active) {
      return {
        allowed: false,
        kind,
        sourceId,
        reasonKey: 'map.reason.sourceInactive',
      };
    }
    return {
      allowed: true,
      kind,
      sourceId,
      sizeOverride: status.sizeOverride,
      rewardMult: status.rewardMult,
    };
  }

  const options = getBattleOptions(pilot, nodeId, adminConfig);
  const matching = options.find((opt) => opt.kind === kind);
  if (matching?.allowed) {
    return {
      allowed: true,
      kind,
      sourceId: null,
    };
  }

  const fallbackReason: BattleOptionReasonKey =
    matching?.reasonKey ??
    (getSectorFaction(pilot, nodeId) === 'allied'
      ? 'map.reason.rearBase'
      : 'map.reason.notFrontline');

  return {
    allowed: false,
    kind,
    sourceId: null,
    reasonKey: fallbackReason,
  };
}
