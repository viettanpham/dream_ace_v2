import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseLifeSecurityBandKey,
  BaseMission,
  BaseRuntimeState,
  PilotAccount,
  SupplyConvoy,
  SupplyConvoyAmbushByBand,
  SupplyConvoysConfig,
  SupplyConvoyStatus,
  WorldNewsEntry,
  WorldOpFaction,
} from '../types/game';
import {
  computeAutoCommittedPower,
  computeAutoEnemyPower,
  computeCommittedGroupsForAuto,
} from './autoMissions';
import { getEffectiveSupplyBundleCost, getBaseSupplyCap } from './baseEconomy';
import { applySecurityJump, getSecurityBand } from './baseLife';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getEnemyIntelLevel } from './enemyFaction';
import { getSectorFaction, neighbours } from './frontline';
import { isTradeHub } from './tradeRoutes';

export const SUPPLY_CONVOY_MAX_NUMBER = 999_999_999;
export const SUPPLY_CONVOY_ID_PREFIX = 'convoy_' as const;
export const CONVOY_AMBUSH_MISSION_PREFIX = 'bm_convoy_amb_' as const;
export const CONVOY_INTERCEPT_MISSION_PREFIX = 'bm_convoy_int_' as const;
const CONVOY_HISTORY_MAX = 12;
const DEFAULT_CONVOY_MISSION_CREDITS = 300;
const DEFAULT_CONVOY_MISSION_WP = 20;

export const DEFAULT_SUPPLY_CONVOYS_CONFIG: SupplyConvoysConfig = {
  enabled: true,
  triggerBelowSupply: 40,
  targetSupply: 80,
  daysPerHop: 3,
  ambushByBand: {
    rat_an_toan: 0,
    an_toan: 0,
    trung_binh: 5,
    nguy_hiem: 15,
    nguy_hiem_cao: 30,
  },
  pirateAmbushBonusPct: 20,
  ambushMissionDays: 2,
  ambushLossCargoPct: 50,
  interceptLossCargoPct: 50,
  interceptCreditSharePct: 30,
};

const BAND_KEYS: readonly (keyof SupplyConvoyAmbushByBand)[] = [
  'rat_an_toan',
  'an_toan',
  'trung_binh',
  'nguy_hiem',
  'nguy_hiem_cao',
];

const VALID_CONVOY_STATUSES: ReadonlySet<SupplyConvoyStatus> = new Set([
  'in_transit',
  'ambushed',
  'arrived',
  'lost',
]);

let convoySeq = 1;

export type ConvoyAmbushBonusProvider = (
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
) => number;

const ambushBonusProviders: ConvoyAmbushBonusProvider[] = [];

export function registerConvoyAmbushBonusProvider(
  fn: ConvoyAmbushBonusProvider
): () => void {
  ambushBonusProviders.push(fn);
  return () => {
    const idx = ambushBonusProviders.indexOf(fn);
    if (idx !== -1) ambushBonusProviders.splice(idx, 1);
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function safeInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = SUPPLY_CONVOY_MAX_NUMBER
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.round(clamp(raw, min, max));
}

export function cloneSupplyConvoysConfig(
  cfg: SupplyConvoysConfig = DEFAULT_SUPPLY_CONVOYS_CONFIG
): SupplyConvoysConfig {
  return {
    enabled: Boolean(cfg.enabled),
    triggerBelowSupply: cfg.triggerBelowSupply,
    targetSupply: cfg.targetSupply,
    daysPerHop: cfg.daysPerHop,
    ambushByBand: { ...cfg.ambushByBand },
    pirateAmbushBonusPct: cfg.pirateAmbushBonusPct,
    ambushMissionDays: cfg.ambushMissionDays,
    ambushLossCargoPct: cfg.ambushLossCargoPct,
    interceptLossCargoPct: cfg.interceptLossCargoPct,
    interceptCreditSharePct: cfg.interceptCreditSharePct,
  };
}

export function sanitizeSupplyConvoysConfig(
  raw?: Partial<SupplyConvoysConfig> | null
): SupplyConvoysConfig {
  const def = DEFAULT_SUPPLY_CONVOYS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneSupplyConvoysConfig(def);
  }
  const ambushByBand: SupplyConvoyAmbushByBand = { ...def.ambushByBand };
  if (raw.ambushByBand && typeof raw.ambushByBand === 'object') {
    for (const k of BAND_KEYS) {
      ambushByBand[k] = safeInt(
        (raw.ambushByBand as unknown as Record<string, unknown>)[k],
        def.ambushByBand[k],
        0,
        100
      );
    }
  }
  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : def.enabled,
    triggerBelowSupply: safeInt(
      raw.triggerBelowSupply,
      def.triggerBelowSupply,
      0,
      SUPPLY_CONVOY_MAX_NUMBER
    ),
    targetSupply: safeInt(
      raw.targetSupply,
      def.targetSupply,
      0,
      SUPPLY_CONVOY_MAX_NUMBER
    ),
    daysPerHop: safeInt(raw.daysPerHop, def.daysPerHop, 1, SUPPLY_CONVOY_MAX_NUMBER),
    ambushByBand,
    pirateAmbushBonusPct: safeInt(
      raw.pirateAmbushBonusPct,
      def.pirateAmbushBonusPct,
      0,
      100
    ),
    ambushMissionDays: safeInt(
      raw.ambushMissionDays,
      def.ambushMissionDays,
      1,
      SUPPLY_CONVOY_MAX_NUMBER
    ),
    ambushLossCargoPct: safeInt(
      raw.ambushLossCargoPct,
      def.ambushLossCargoPct,
      0,
      100
    ),
    interceptLossCargoPct: safeInt(
      raw.interceptLossCargoPct,
      def.interceptLossCargoPct,
      0,
      100
    ),
    interceptCreditSharePct: safeInt(
      raw.interceptCreditSharePct,
      def.interceptCreditSharePct,
      0,
      100
    ),
  };
}

export function sanitizePilotSupplyConvoys(
  raw: unknown
): SupplyConvoy[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: SupplyConvoy[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<SupplyConvoy>;
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : '';
    const faction: WorldOpFaction | null =
      r.faction === 'allied' || r.faction === 'hostile' ? r.faction : null;
    const fromSectorId =
      typeof r.fromSectorId === 'string' && r.fromSectorId.trim()
        ? r.fromSectorId.trim()
        : '';
    const toSectorId =
      typeof r.toSectorId === 'string' && r.toSectorId.trim()
        ? r.toSectorId.trim()
        : '';
    if (!id || !faction || !fromSectorId || !toSectorId) continue;
    const path = Array.isArray(r.path)
      ? r.path.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : [fromSectorId, toSectorId];
    if (path.length < 2) continue;
    const status: SupplyConvoyStatus =
      typeof r.status === 'string' && VALID_CONVOY_STATUSES.has(r.status as SupplyConvoyStatus)
        ? (r.status as SupplyConvoyStatus)
        : 'in_transit';
    const startDay = safeInt(r.startDay, 0);
    const totalDays = safeInt(r.totalDays, 3, 1);
    const arrivalDay = safeInt(r.arrivalDay, startDay + totalDays, startDay);
    const cargo = typeof r.cargo === 'number' && Number.isFinite(r.cargo) ? round2(Math.max(0, r.cargo)) : 0;
    const cargoInitial =
      typeof r.cargoInitial === 'number' && Number.isFinite(r.cargoInitial)
        ? round2(Math.max(cargo, r.cargoInitial))
        : cargo;
    const cargoValueCr = safeInt(r.cargoValueCr, 0);
    const currentStepIndex = clamp(
      safeInt(r.currentStepIndex, 0, 0, path.length - 1),
      0,
      path.length - 1
    );
    out.push({
      id,
      faction,
      fromSectorId,
      toSectorId,
      path,
      currentStepIndex,
      startDay,
      arrivalDay,
      totalDays,
      cargo,
      cargoInitial,
      cargoValueCr,
      status,
      ...(typeof r.ambushMissionId === 'string' && r.ambushMissionId
        ? { ambushMissionId: r.ambushMissionId }
        : {}),
      ...(typeof r.ambushBaseId === 'string' && r.ambushBaseId
        ? { ambushBaseId: r.ambushBaseId }
        : {}),
      ...(typeof r.ambushExpiresDay === 'number' && Number.isFinite(r.ambushExpiresDay)
        ? { ambushExpiresDay: Math.max(0, Math.floor(r.ambushExpiresDay)) }
        : {}),
      ...(Array.isArray(r.interceptMissionIds) && r.interceptMissionIds.length > 0
        ? {
            interceptMissionIds: r.interceptMissionIds.filter(
              (m): m is string => typeof m === 'string' && m.length > 0
            ),
          }
        : {}),
      ...(typeof r.lastTickDay === 'number' && Number.isFinite(r.lastTickDay)
        ? { lastTickDay: Math.max(0, Math.floor(r.lastTickDay)) }
        : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

function appendNewsCapped(
  existing: readonly WorldNewsEntry[] | undefined,
  incoming: readonly WorldNewsEntry[],
  newsCap: number
): WorldNewsEntry[] | undefined {
  if (incoming.length === 0) return existing ? [...existing] : undefined;
  const merged = [...(existing ?? []), ...incoming];
  if (newsCap <= 0) return [];
  return merged.length > newsCap ? merged.slice(merged.length - newsCap) : merged;
}

function isOperationalOwnBase(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  faction: WorldOpFaction
): boolean {
  const st = pilot.baseStates?.[sectorId];
  if (!st || st.status !== 'operational') return false;
  return getSectorFaction(pilot, sectorId) === faction;
}

/**
 * Finds the shortest path strictly through own operational bases from the nearest
 * own trade hub (`hubId !== targetSectorId`) to `targetSectorId`.
 * Returns `[hubId, ..., targetSectorId]` or `null` if no hub is reachable.
 */
export function findShortestOwnPathFromNearestHub(
  pilot: Pick<PilotAccount, 'baseStates'>,
  targetSectorId: string,
  faction: WorldOpFaction,
  baseLifeCfg: BaseLifeConfig
): string[] | null {
  if (!isOperationalOwnBase(pilot, targetSectorId, faction)) return null;

  const allowed = new Set<string>();
  const hubs = new Set<string>();
  for (const node of getMapNodes()) {
    if (!isOperationalOwnBase(pilot, node.id, faction)) continue;
    allowed.add(node.id);
    if (
      node.id !== targetSectorId &&
      isTradeHub(
        { baseType: node.baseType, life: pilot.baseStates?.[node.id]?.life },
        baseLifeCfg.trade
      )
    ) {
      hubs.add(node.id);
    }
  }
  if (hubs.size === 0) return null;

  const dist = new Map<string, number>([[targetSectorId, 0]]);
  const parent = new Map<string, string>();
  const queue: string[] = [targetSectorId];
  let head = 0;
  let bestDist = Infinity;
  const foundHubs: string[] = [];

  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist.get(cur)!;
    if (d > bestDist) break;
    if (hubs.has(cur)) {
      bestDist = d;
      foundHubs.push(cur);
      continue;
    }
    const nbs = [...neighbours(cur)].sort();
    for (const nb of nbs) {
      if (!allowed.has(nb) || dist.has(nb)) continue;
      dist.set(nb, d + 1);
      parent.set(nb, cur);
      queue.push(nb);
    }
  }

  if (foundHubs.length === 0) return null;
  foundHubs.sort();
  const chosenHub = foundHubs[0];
  // Reconstruct path from chosenHub -> targetSectorId
  const path: string[] = [chosenHub];
  let step = chosenHub;
  while (step !== targetSectorId) {
    const next = parent.get(step);
    if (!next) return null;
    path.push(next);
    step = next;
  }
  return path.length >= 2 ? path : null;
}

function findShortestOwnPathBetween(
  pilot: Pick<PilotAccount, 'baseStates'>,
  fromId: string,
  toId: string,
  faction: WorldOpFaction
): string[] | null {
  if (fromId === toId) return [fromId];
  if (
    !isOperationalOwnBase(pilot, fromId, faction) ||
    !isOperationalOwnBase(pilot, toId, faction)
  ) {
    return null;
  }
  const visited = new Set<string>([fromId]);
  const parent = new Map<string, string>();
  const queue: string[] = [fromId];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const nb of [...neighbours(cur)].sort()) {
      if (visited.has(nb) || !isOperationalOwnBase(pilot, nb, faction)) continue;
      visited.add(nb);
      parent.set(nb, cur);
      if (nb === toId) {
        const path: string[] = [toId];
        let step = cur;
        while (step !== fromId) {
          path.push(step);
          step = parent.get(step)!;
        }
        path.push(fromId);
        path.reverse();
        return path;
      }
      queue.push(nb);
    }
  }
  return null;
}

export function getActiveSupplyConvoys(
  pilot: Pick<PilotAccount, 'supplyConvoys'>,
  faction?: WorldOpFaction
): SupplyConvoy[] {
  const list = pilot.supplyConvoys ?? [];
  return list.filter(
    (c) =>
      (c.status === 'in_transit' || c.status === 'ambushed') &&
      (!faction || c.faction === faction)
  );
}

export function getConvoyCurrentSectorId(convoy: SupplyConvoy): string {
  const idx = clamp(
    Math.floor(convoy.currentStepIndex),
    0,
    Math.max(0, convoy.path.length - 1)
  );
  return convoy.path[idx] ?? convoy.fromSectorId;
}

export function getConvoyDaysLeft(convoy: SupplyConvoy, currentDay: number): number {
  return Math.max(0, Math.ceil(convoy.arrivalDay - Math.max(0, Math.floor(currentDay))));
}

function addMissionToBase(
  pilot: PilotAccount,
  baseId: string,
  mission: BaseMission
): PilotAccount {
  const bs = pilot.baseStates?.[baseId];
  if (!bs?.life) return pilot;
  const existing = (bs.life.missions ?? []).filter((m) => m.id !== mission.id);
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [baseId]: {
        ...bs,
        life: {
          ...bs.life,
          missions: [...existing, mission],
        },
      },
    },
  };
}

function removeMissionIdsFromAllBases(
  pilot: PilotAccount,
  ids: ReadonlySet<string>
): PilotAccount {
  if (ids.size === 0) return pilot;
  let changed = false;
  const nextBaseStates: Record<string, BaseRuntimeState> = { ...pilot.baseStates };
  for (const [baseId, bs] of Object.entries(pilot.baseStates ?? {})) {
    const prev = bs?.life?.missions;
    if (!bs?.life || !Array.isArray(prev) || prev.length === 0) continue;
    const filtered = prev.filter((m) => !ids.has(m.id));
    if (filtered.length === prev.length) continue;
    changed = true;
    const nextLife = { ...bs.life };
    if (filtered.length > 0) {
      nextLife.missions = filtered;
    } else {
      delete nextLife.missions;
    }
    nextBaseStates[baseId] = { ...bs, life: nextLife };
  }
  return changed ? { ...pilot, baseStates: nextBaseStates } : pilot;
}

function getBaseBandKey(
  pilot: Pick<PilotAccount, 'baseStates'>,
  sectorId: string,
  baseLifeCfg: BaseLifeConfig
): keyof SupplyConvoyAmbushByBand {
  const st = pilot.baseStates?.[sectorId];
  const score = st?.life?.score ?? 40;
  const { band } = getSecurityBand(score, baseLifeCfg);
  const k = band.key as BaseLifeSecurityBandKey;
  if (
    k === 'rat_an_toan' ||
    k === 'an_toan' ||
    k === 'trung_binh' ||
    k === 'nguy_hiem' ||
    k === 'nguy_hiem_cao'
  ) {
    return k;
  }
  return 'trung_binh';
}

export function computeConvoyDailyAmbushChancePct(
  pilot: PilotAccount,
  convoy: SupplyConvoy,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const cfg = sanitizeSupplyConvoysConfig(adminConfig?.supplyConvoys);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const sectorId = getConvoyCurrentSectorId(convoy);
  const bandKey = getBaseBandKey(pilot, sectorId, lifeCfg);
  let chance = cfg.ambushByBand[bandKey] ?? 0;

  const hasPirate = (pilot.pirateIncidents ?? []).some(
    (inc) => inc.nodeId === sectorId
  );
  if (hasPirate) {
    chance += cfg.pirateAmbushBonusPct;
  }

  for (const provider of ambushBonusProviders) {
    chance += Math.max(0, provider(pilot, sectorId, adminConfig));
  }

  return clamp(Math.round(chance), 0, 100);
}

/**
 * Forces or rolls an ambush on an active `in_transit` supply convoy.
 * Used both by daily ambush rolls and by the `chan_doan_tiep_te` WorldOp (cost 80).
 */
export function triggerConvoyAmbush(
  pilot: PilotAccount,
  convoyId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { forcedByOp?: boolean }
): { pilot: PilotAccount; ambushed: boolean; convoy?: SupplyConvoy; news?: WorldNewsEntry } {
  const cfg = sanitizeSupplyConvoysConfig(adminConfig?.supplyConvoys);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const safeDay = Math.max(0, Math.floor(day));
  const convoys = pilot.supplyConvoys ?? [];
  const idx = convoys.findIndex(
    (c) => c.id === convoyId && c.status === 'in_transit'
  );
  if (idx === -1) {
    return { pilot, ambushed: false };
  }

  const convoy = convoys[idx];
  const curSector = getConvoyCurrentSectorId(convoy);
  const ambushBaseId = isOperationalOwnBase(pilot, curSector, convoy.faction)
    ? curSector
    : convoy.path.find((id) => isOperationalOwnBase(pilot, id, convoy.faction)) ??
      curSector;
  const expiresDay = safeDay + Math.max(1, cfg.ambushMissionDays);
  let missionId: string | undefined;
  let nextPilot = pilot;

  if (convoy.faction === 'allied' && ambushBaseId) {
    missionId = `${CONVOY_AMBUSH_MISSION_PREFIX}${convoy.id}_${safeDay}`;
    const node = getMapNodeById(ambushBaseId);
    const mission: BaseMission = {
      id: missionId,
      kind: 'ho_tong',
      targetId: convoy.toSectorId,
      convoyId: convoy.id,
      expiresDay,
      size: node?.squadSize ?? 4,
      rewardCredits: DEFAULT_CONVOY_MISSION_CREDITS,
      rewardWp: DEFAULT_CONVOY_MISSION_WP,
    };
    nextPilot = addMissionToBase(nextPilot, ambushBaseId, mission);
  }

  const updatedConvoy: SupplyConvoy = {
    ...convoy,
    status: 'ambushed',
    ambushBaseId,
    ambushExpiresDay: expiresDay,
    ...(missionId ? { ambushMissionId: missionId } : {}),
  };

  const nextConvoys = convoys.map((c, i) => (i === idx ? updatedConvoy : c));
  const news: WorldNewsEntry = {
    day: safeDay,
    kind: 'convoy',
    sectorId: ambushBaseId,
    otherId: convoy.toSectorId,
    params: {
      phase: 'ambushed',
      convoyId: convoy.id,
      faction: convoy.faction,
      ...(missionId ? { missionId } : {}),
      forced: Boolean(opts?.forcedByOp),
      expiresDay,
    },
  };
  const nextNews = appendNewsCapped(nextPilot.worldNews, [news], lifeCfg.newsSize);
  return {
    pilot: {
      ...nextPilot,
      supplyConvoys: nextConvoys,
      ...(nextNews !== undefined ? { worldNews: nextNews } : {}),
    },
    ambushed: true,
    convoy: updatedConvoy,
    news,
  };
}

/**
 * Settles an ambushed convoy after a battle (win or loss) or auto-resolution.
 * On loss (or timeout loss): cargo reduced by `ambushLossCargoPct` (default 50%).
 */
export function resolveConvoyAmbushResult(
  pilot: PilotAccount,
  convoyId: string,
  defendedWon: boolean,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; resolved: boolean; convoy?: SupplyConvoy; news?: WorldNewsEntry } {
  const cfg = sanitizeSupplyConvoysConfig(adminConfig?.supplyConvoys);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const safeDay = Math.max(0, Math.floor(day));
  const convoys = pilot.supplyConvoys ?? [];
  const idx = convoys.findIndex((c) => c.id === convoyId);
  if (idx === -1) {
    return { pilot, resolved: false };
  }

  const convoy = convoys[idx];
  let nextPilot = pilot;
  if (convoy.ambushMissionId) {
    nextPilot = removeMissionIdsFromAllBases(
      nextPilot,
      new Set([convoy.ambushMissionId])
    );
  }

  const lossRatio = defendedWon ? 0 : clamp(cfg.ambushLossCargoPct, 0, 100) / 100;
  const nextCargo = round2(Math.max(0, convoy.cargo * (1 - lossRatio)));
  const nextValueCr = Math.max(0, Math.round(convoy.cargoValueCr * (1 - lossRatio)));
  const {
    ambushMissionId: _m,
    ambushBaseId: _b,
    ambushExpiresDay: _e,
    ...restConvoy
  } = convoy;
  const updatedConvoy: SupplyConvoy = {
    ...restConvoy,
    cargo: nextCargo,
    cargoValueCr: nextValueCr,
    status: convoy.status === 'ambushed' ? 'in_transit' : convoy.status,
  };
  const nextConvoys = convoys.map((c, i) => (i === idx ? updatedConvoy : c));
  const news: WorldNewsEntry = {
    day: safeDay,
    kind: 'convoy',
    sectorId: convoy.ambushBaseId ?? getConvoyCurrentSectorId(convoy),
    otherId: convoy.toSectorId,
    params: {
      phase: defendedWon ? 'ambush_won' : 'ambush_lost',
      convoyId: convoy.id,
      faction: convoy.faction,
      remainingCargo: nextCargo,
    },
  };
  const nextNews = appendNewsCapped(nextPilot.worldNews, [news], lifeCfg.newsSize);
  return {
    pilot: {
      ...nextPilot,
      supplyConvoys: nextConvoys,
      ...(nextNews !== undefined ? { worldNews: nextNews } : {}),
    },
    resolved: true,
    convoy: updatedConvoy,
    news,
  };
}

function compareBasePatrolVsAmbushPower(
  pilot: PilotAccount,
  baseId: string,
  faction: WorldOpFaction,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const bs = pilot.baseStates?.[baseId];
  const node = getMapNodeById(baseId);
  const normalSize = node?.squadSize ?? 4;
  if (!bs?.life || getSectorFaction(pilot, baseId) !== faction) return false;

  const groups = computeCommittedGroupsForAuto(
    pilot,
    baseId,
    'patrol',
    day,
    adminConfig
  );
  let committed = groups.reduce((s, g) => s + g.total, 0);
  if (committed <= 0) {
    committed = Math.min(normalSize, Math.max(0, bs.life.garrison.ready));
  }
  const ownPower = computeAutoCommittedPower(
    baseId,
    bs.life,
    faction,
    committed,
    lifeCfg,
    adminConfig
  );
  const enemyPower = computeAutoEnemyPower(normalSize);
  return committed > 0 && ownPower >= enemyPower;
}

/**
 * Resolves an ambushed allied convoy immediately via `[Căn cứ tự điều quân]`.
 */
export function runConvoyAmbushAutoNow(
  pilot: PilotAccount,
  convoyId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { ok: boolean; won: boolean; pilot: PilotAccount; news?: WorldNewsEntry } {
  const convoy = (pilot.supplyConvoys ?? []).find(
    (c) => c.id === convoyId && c.status === 'ambushed'
  );
  if (!convoy) {
    return { ok: false, won: false, pilot };
  }
  const baseId = convoy.ambushBaseId ?? getConvoyCurrentSectorId(convoy);
  const won = compareBasePatrolVsAmbushPower(
    pilot,
    baseId,
    convoy.faction,
    day,
    adminConfig
  );
  const res = resolveConvoyAmbushResult(pilot, convoyId, won, day, adminConfig);
  return { ok: res.resolved, won, pilot: res.pilot, news: res.news };
}

/**
 * Resolves a won `'chan_doan_dich'` mission against an enemy supply convoy:
 * enemy convoy loses `interceptLossCargoPct` (50%) cargo, and player receives
 * `interceptCreditSharePct` (30%) of its cargo value in CR.
 */
export function resolveConvoyInterceptWin(
  pilot: PilotAccount,
  convoyId: string,
  missionId: string | undefined,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  pilot: PilotAccount;
  intercepted: boolean;
  creditLoot: number;
  convoy?: SupplyConvoy;
  news?: WorldNewsEntry;
} {
  const cfg = sanitizeSupplyConvoysConfig(adminConfig?.supplyConvoys);
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const safeDay = Math.max(0, Math.floor(day));
  const convoys = pilot.supplyConvoys ?? [];
  const idx = convoys.findIndex(
    (c) =>
      c.id === convoyId && (c.status === 'in_transit' || c.status === 'ambushed')
  );
  let nextPilot = missionId
    ? removeMissionIdsFromAllBases(pilot, new Set([missionId]))
    : pilot;

  if (idx === -1) {
    return { pilot: nextPilot, intercepted: false, creditLoot: 0 };
  }

  const convoy = convoys[idx];
  const lossRatio = clamp(cfg.interceptLossCargoPct, 0, 100) / 100;
  const shareRatio = clamp(cfg.interceptCreditSharePct, 0, 100) / 100;
  const creditLoot = Math.max(0, Math.round(convoy.cargoValueCr * shareRatio));
  const nextCargo = round2(Math.max(0, convoy.cargo * (1 - lossRatio)));
  const nextValueCr = Math.max(0, Math.round(convoy.cargoValueCr * (1 - lossRatio)));
  const remainingInterceptIds = (convoy.interceptMissionIds ?? []).filter(
    (id) => id !== missionId
  );

  const updatedConvoy: SupplyConvoy = {
    ...convoy,
    cargo: nextCargo,
    cargoValueCr: nextValueCr,
    ...(remainingInterceptIds.length > 0
      ? { interceptMissionIds: remainingInterceptIds }
      : {}),
  };
  if (remainingInterceptIds.length === 0) {
    delete updatedConvoy.interceptMissionIds;
  }

  const nextConvoys = convoys.map((c, i) => (i === idx ? updatedConvoy : c));
  const news: WorldNewsEntry = {
    day: safeDay,
    kind: 'convoy',
    sectorId: getConvoyCurrentSectorId(convoy),
    otherId: convoy.toSectorId,
    params: {
      phase: 'intercepted',
      convoyId: convoy.id,
      faction: convoy.faction,
      creditLoot,
      remainingCargo: nextCargo,
    },
  };
  const nextNews = appendNewsCapped(nextPilot.worldNews, [news], lifeCfg.newsSize);
  nextPilot = {
    ...nextPilot,
    credits: nextPilot.credits + creditLoot,
    supplyConvoys: nextConvoys,
    ...(nextNews !== undefined ? { worldNews: nextNews } : {}),
  };

  return {
    pilot: nextPilot,
    intercepted: true,
    creditLoot,
    convoy: updatedConvoy,
    news,
  };
}

/**
 * Resolves a `'chan_doan_dich'` mission immediately via `[Căn cứ tự điều quân]`.
 */
export function runConvoyInterceptAutoNow(
  pilot: PilotAccount,
  convoyId: string,
  baseId: string,
  missionId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): {
  ok: boolean;
  won: boolean;
  creditLoot: number;
  pilot: PilotAccount;
  news?: WorldNewsEntry;
} {
  const convoy = (pilot.supplyConvoys ?? []).find(
    (c) =>
      c.id === convoyId && (c.status === 'in_transit' || c.status === 'ambushed')
  );
  if (!convoy) {
    return {
      ok: false,
      won: false,
      creditLoot: 0,
      pilot: removeMissionIdsFromAllBases(pilot, new Set([missionId])),
    };
  }
  const won = compareBasePatrolVsAmbushPower(
    pilot,
    baseId,
    'allied',
    day,
    adminConfig
  );
  if (won) {
    const res = resolveConvoyInterceptWin(
      pilot,
      convoyId,
      missionId,
      day,
      adminConfig
    );
    return {
      ok: res.intercepted,
      won: true,
      creditLoot: res.creditLoot,
      pilot: res.pilot,
      news: res.news,
    };
  }
  return {
    ok: true,
    won: false,
    creditLoot: 0,
    pilot: removeMissionIdsFromAllBases(pilot, new Set([missionId])),
  };
}

/**
 * Spawns a supply convoy for a base if supply < `triggerBelowSupply`,
 * no active convoy is heading there, a trade hub is reachable through own bases,
 * and the receiver can afford at least 1 supply unit (when price > 0).
 */
export function spawnSupplyConvoyForBase(
  pilot: PilotAccount,
  targetSectorId: string,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; convoy?: SupplyConvoy; news?: WorldNewsEntry } {
  const cfg = sanitizeSupplyConvoysConfig(adminConfig?.supplyConvoys);
  if (!cfg.enabled) return { pilot };

  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const bs = pilot.baseStates?.[targetSectorId];
  const node = getMapNodeById(targetSectorId);
  if (!bs?.life || !node || bs.status !== 'operational') return { pilot };

  const faction = getSectorFaction(pilot, targetSectorId);
  if (faction !== 'allied' && faction !== 'hostile') return { pilot };
  if (bs.life.supply >= cfg.triggerBelowSupply) return { pilot };

  const alreadyActive = getActiveSupplyConvoys(pilot, faction).some(
    (c) => c.toSectorId === targetSectorId
  );
  if (alreadyActive) return { pilot };

  const path = findShortestOwnPathFromNearestHub(
    pilot,
    targetSectorId,
    faction,
    lifeCfg
  );
  if (!path || path.length < 2) return { pilot };

  const desiredCargo = round2(Math.max(0, cfg.targetSupply - bs.life.supply));
  if (desiredCargo <= 0) return { pilot };

  const bundleCostPer10 = getEffectiveSupplyBundleCost(
    bs.life,
    node.baseType,
    lifeCfg,
    adminConfig?.nationBuffs
  );
  const unitPrice = bundleCostPer10 / 10;
  const availableFund = Math.max(0, bs.life.fund ?? 0);

  let cargo = desiredCargo;
  let paidCr = 0;
  if (unitPrice > 0) {
    const fullCost = Math.round(desiredCargo * unitPrice);
    if (availableFund >= fullCost) {
      paidCr = fullCost;
      cargo = desiredCargo;
    } else {
      paidCr = Math.floor(availableFund);
      cargo = round2(paidCr / unitPrice);
      if (cargo < 1) {
        return { pilot };
      }
    }
  }

  const safeDay = Math.max(0, Math.floor(day));
  const hops = path.length - 1;
  const totalDays = Math.max(1, hops * cfg.daysPerHop);
  const convoyId = `${SUPPLY_CONVOY_ID_PREFIX}${safeDay}_${convoySeq++}`;

  const convoy: SupplyConvoy = {
    id: convoyId,
    faction,
    fromSectorId: path[0],
    toSectorId: targetSectorId,
    path,
    currentStepIndex: 0,
    startDay: safeDay,
    arrivalDay: safeDay + totalDays,
    totalDays,
    cargo,
    cargoInitial: cargo,
    cargoValueCr: paidCr,
    status: 'in_transit',
    lastTickDay: safeDay,
  };

  const nextFund = Math.max(0, Math.round(availableFund - paidCr));
  const news: WorldNewsEntry = {
    day: safeDay,
    kind: 'convoy',
    sectorId: targetSectorId,
    otherId: path[0],
    params: {
      phase: 'started',
      convoyId,
      faction,
      cargo,
      paidCr,
      hops,
      totalDays,
    },
  };
  const nextNews = appendNewsCapped(pilot.worldNews, [news], lifeCfg.newsSize);
  const nextConvoys = [...(pilot.supplyConvoys ?? []), convoy];

  return {
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [targetSectorId]: {
          ...bs,
          life: {
            ...bs.life,
            fund: nextFund,
          },
        },
      },
      supplyConvoys: nextConvoys,
      ...(nextNews !== undefined ? { worldNews: nextNews } : {}),
    },
    convoy,
    news,
  };
}

export interface DailySupplyConvoysResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * Runs once per world day (both factions identical rules):
 * 1. Resolves expired ambushes, advances active convoys, delivers arrived convoys,
 *    rolls daily ambushes, and posts `chan_doan_dich` when enemy convoys pass next
 *    to our bases with intel >= 1.
 * 2. Spawns new convoys for bases with supply < `triggerBelowSupply`.
 */
export function runSupplyConvoysForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): DailySupplyConvoysResult {
  const cfg = sanitizeSupplyConvoysConfig(adminConfig?.supplyConvoys);
  if (!cfg.enabled) {
    return { pilot, news: [] };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const lifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const emittedNews: WorldNewsEntry[] = [];
  let workingPilot = pilot;

  const existingIds = (workingPilot.supplyConvoys ?? []).map((c) => c.id);

  for (const convoyId of existingIds) {
    const curList = workingPilot.supplyConvoys ?? [];
    const idx = curList.findIndex((c) => c.id === convoyId);
    if (idx === -1) continue;
    let convoy = curList[idx];
    if (convoy.status !== 'in_transit' && convoy.status !== 'ambushed') {
      continue;
    }

    // 1a. Resolve expired ambush automatically by force comparison
    if (
      convoy.status === 'ambushed' &&
      convoy.ambushExpiresDay !== undefined &&
      safeDay >= convoy.ambushExpiresDay
    ) {
      const ambushBaseId = convoy.ambushBaseId ?? getConvoyCurrentSectorId(convoy);
      const won = compareBasePatrolVsAmbushPower(
        workingPilot,
        ambushBaseId,
        convoy.faction,
        safeDay,
        adminConfig
      );
      const res = resolveConvoyAmbushResult(
        workingPilot,
        convoy.id,
        won,
        safeDay,
        adminConfig
      );
      workingPilot = res.pilot;
      if (res.news) emittedNews.push(res.news);
      const refreshed = (workingPilot.supplyConvoys ?? []).find(
        (c) => c.id === convoyId
      );
      if (!refreshed) continue;
      convoy = refreshed;
    }

    if (convoy.status !== 'in_transit') continue;

    // 1b. Verify destination & path still belong to convoy faction
    if (!isOperationalOwnBase(workingPilot, convoy.toSectorId, convoy.faction)) {
      const cleanupIds = new Set<string>(convoy.interceptMissionIds ?? []);
      if (convoy.ambushMissionId) cleanupIds.add(convoy.ambushMissionId);
      workingPilot = removeMissionIdsFromAllBases(workingPilot, cleanupIds);
      const lostConvoy: SupplyConvoy = {
        ...convoy,
        status: 'lost',
        lastTickDay: safeDay,
      };
      workingPilot = {
        ...workingPilot,
        supplyConvoys: (workingPilot.supplyConvoys ?? []).map((c) =>
          c.id === convoy.id ? lostConvoy : c
        ),
      };
      continue;
    }

    // Re-check intermediate path; try re-route if broken
    const curNodeId = getConvoyCurrentSectorId(convoy);
    const remainingBroken = convoy.path
      .slice(convoy.currentStepIndex)
      .some((nid) => !isOperationalOwnBase(workingPilot, nid, convoy.faction));
    if (remainingBroken) {
      const reroute = findShortestOwnPathBetween(
        workingPilot,
        isOperationalOwnBase(workingPilot, curNodeId, convoy.faction)
          ? curNodeId
          : convoy.fromSectorId,
        convoy.toSectorId,
        convoy.faction
      );
      if (!reroute || reroute.length < 2) {
        const cleanupIds = new Set<string>(convoy.interceptMissionIds ?? []);
        workingPilot = removeMissionIdsFromAllBases(workingPilot, cleanupIds);
        const lostConvoy: SupplyConvoy = {
          ...convoy,
          status: 'lost',
          lastTickDay: safeDay,
        };
        workingPilot = {
          ...workingPilot,
          supplyConvoys: (workingPilot.supplyConvoys ?? []).map((c) =>
            c.id === convoy.id ? lostConvoy : c
          ),
        };
        continue;
      }
      convoy = {
        ...convoy,
        path: reroute,
        currentStepIndex: 0,
      };
    }

    // 1c. Advance step along path
    const elapsed = Math.max(0, safeDay - convoy.startDay);
    const ratio = clamp(elapsed / Math.max(1, convoy.totalDays), 0, 1);
    const nextStep = Math.min(
      convoy.path.length - 1,
      Math.floor(ratio * (convoy.path.length - 1))
    );
    convoy = {
      ...convoy,
      currentStepIndex: nextStep,
      lastTickDay: safeDay,
    };

    // 1d. Check arrival
    if (safeDay >= convoy.arrivalDay) {
      const cleanupIds = new Set<string>(convoy.interceptMissionIds ?? []);
      if (convoy.ambushMissionId) cleanupIds.add(convoy.ambushMissionId);
      workingPilot = removeMissionIdsFromAllBases(workingPilot, cleanupIds);

      const destState = workingPilot.baseStates?.[convoy.toSectorId];
      const destNode = getMapNodeById(convoy.toSectorId);
      if (destState?.life && destNode) {
        const cap = getBaseSupplyCap(destState.life, destNode.baseType, lifeCfg);
        const nextSupply = round2(clamp(destState.life.supply + convoy.cargo, 0, cap));
        workingPilot = {
          ...workingPilot,
          baseStates: {
            ...workingPilot.baseStates,
            [convoy.toSectorId]: {
              ...destState,
              life: {
                ...destState.life,
                supply: nextSupply,
              },
            },
          },
        };
        workingPilot = applySecurityJump(
          workingPilot,
          convoy.toSectorId,
          'supplyDelivered',
          lifeCfg
        );
      }

      const arrivedConvoy: SupplyConvoy = {
        ...convoy,
        currentStepIndex: convoy.path.length - 1,
        status: 'arrived',
      };
      const arrivalNews: WorldNewsEntry = {
        day: safeDay,
        kind: 'convoy',
        sectorId: convoy.toSectorId,
        otherId: convoy.fromSectorId,
        params: {
          phase: 'arrived',
          convoyId: convoy.id,
          faction: convoy.faction,
          cargo: convoy.cargo,
        },
      };
      emittedNews.push(arrivalNews);
      const nextNews = appendNewsCapped(
        workingPilot.worldNews,
        [arrivalNews],
        lifeCfg.newsSize
      );
      workingPilot = {
        ...workingPilot,
        supplyConvoys: (workingPilot.supplyConvoys ?? []).map((c) =>
          c.id === convoy.id ? arrivedConvoy : c
        ),
        ...(nextNews !== undefined ? { worldNews: nextNews } : {}),
      };
      continue;
    }

    // Persist step update before ambush/intercept checks
    workingPilot = {
      ...workingPilot,
      supplyConvoys: (workingPilot.supplyConvoys ?? []).map((c) =>
        c.id === convoy.id ? convoy : c
      ),
    };

    // 1e. Daily ambush check
    const ambushChancePct = computeConvoyDailyAmbushChancePct(
      workingPilot,
      convoy,
      adminConfig
    );
    if (ambushChancePct > 0 && rng() * 100 < ambushChancePct) {
      const amb = triggerConvoyAmbush(
        workingPilot,
        convoy.id,
        safeDay,
        adminConfig
      );
      workingPilot = amb.pilot;
      if (amb.news) emittedNews.push(amb.news);
      if (amb.convoy) convoy = amb.convoy;
    }

    // 1f. Hostile convoy passing next to an allied base with intel >= 1 -> `chan_doan_dich`
    if (convoy.faction === 'hostile') {
      const curSector = getConvoyCurrentSectorId(convoy);
      const intelLv = getEnemyIntelLevel(workingPilot, curSector);
      if (intelLv >= 1) {
        const adjAllied = [...neighbours(curSector)]
          .sort()
          .filter((nid) => isOperationalOwnBase(workingPilot, nid, 'allied'));
        if (adjAllied.length > 0) {
          const baseId = adjAllied[0];
          const missionId = `${CONVOY_INTERCEPT_MISSION_PREFIX}${convoy.id}_${baseId}`;
          const existingOnBase = (
            workingPilot.baseStates?.[baseId]?.life?.missions ?? []
          ).some((m) => m.id === missionId);
          const alreadyTracked = (convoy.interceptMissionIds ?? []).includes(
            missionId
          );
          if (!existingOnBase && !alreadyTracked) {
            const node = getMapNodeById(baseId);
            const expiresDay = Math.min(
              convoy.arrivalDay,
              safeDay + Math.max(1, cfg.ambushMissionDays)
            );
            const mission: BaseMission = {
              id: missionId,
              kind: 'chan_doan_dich',
              targetId: curSector,
              convoyId: convoy.id,
              expiresDay: Math.max(safeDay + 1, expiresDay),
              size: node?.squadSize ?? 4,
              rewardCredits: DEFAULT_CONVOY_MISSION_CREDITS,
              rewardWp: DEFAULT_CONVOY_MISSION_WP,
            };
            workingPilot = addMissionToBase(workingPilot, baseId, mission);
            const updatedIds = [...(convoy.interceptMissionIds ?? []), missionId];
            workingPilot = {
              ...workingPilot,
              supplyConvoys: (workingPilot.supplyConvoys ?? []).map((c) =>
                c.id === convoy.id
                  ? { ...c, interceptMissionIds: updatedIds }
                  : c
              ),
            };
          }
        }
      }
    }
  }

  // 2. Spawn new convoys for bases with supply < triggerBelowSupply (both factions)
  const allNodes = [...getMapNodes()].sort((a, b) => a.id.localeCompare(b.id));
  for (const node of allNodes) {
    const res = spawnSupplyConvoyForBase(
      workingPilot,
      node.id,
      safeDay,
      adminConfig
    );
    if (res.convoy) {
      workingPilot = res.pilot;
      if (res.news) emittedNews.push(res.news);
    }
  }

  // 3. Trim finished convoy history while preserving all active convoys
  const finalList = workingPilot.supplyConvoys ?? [];
  if (finalList.length > 0) {
    const active = finalList.filter(
      (c) => c.status === 'in_transit' || c.status === 'ambushed'
    );
    const done = finalList
      .filter((c) => c.status === 'arrived' || c.status === 'lost')
      .slice(-CONVOY_HISTORY_MAX);
    const trimmed = [...active, ...done];
    if (trimmed.length !== finalList.length) {
      workingPilot = {
        ...workingPilot,
        supplyConvoys: trimmed,
      };
    }
  }

  return {
    pilot: workingPilot,
    news: emittedNews,
  };
}
