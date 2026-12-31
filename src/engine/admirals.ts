import { getCachedConfig, setCachedConfig } from './configCache';
import rawAdmiralsData from '../data/admirals.json';
import type {
  ActiveBattleAdmiralEffect,
  AdminConfig,
  AdmiralClassDef,
  AdmiralEffectDef,
  AdmiralEffectWhen,
  AdmiralsConfig,
  BaseFaction,
  BattleAdmiralContext,
  BattleKind,
  CombatSide,
  CombatUnit,
  Fleet,
  FleetCommandState,
  FleetFaction,
  FleetRank,
  FleetRanksConfig,
  FleetRole,
  Language,
  LegendaryAdmiralDef,
  PilotAccount,
  PilotAdmiralsState,
  PilotRecruitAdmiral,
} from '../types/game';
import { getSectorFaction, neighbours } from './frontline';
import {
  applyReductionFloor,
  getSupportRecruitCostPct,
} from './nationBuffs';
import { getActivePolicyEntriesForSide } from './nationPolicies';
import {
  registerTravelModsProvider,
  type FleetTravelMods,
  type TravelUnitLike,
} from './travel';
import {
  getHighestActiveSecretaryForFleet,
  getHighestActiveSecretaryForFleets,
  getLeaderSecretaryPriority,
  pruneOrphanSecretaries,
} from './secretaries';

export const ADMIRALS_MAX_NUM = 999_999_999;

export const DEFAULT_ADMIRALS_CONFIG: AdmiralsConfig = {
  switchOn: true,
  recruitBuffPct: 50,
  recruitCost: 10000,
  trainingMonthsLegendary: 3,
  trainingMonthsRecruit: 6,
};

interface AdmiralsJsonSchema {
  version: number;
  recruitNamePools: {
    ally: string[];
    enemy: string[];
  };
  classes: AdmiralClassDef[];
  legendary: LegendaryAdmiralDef[];
}

const ADMIRALS_DATA = rawAdmiralsData as unknown as AdmiralsJsonSchema;

export const ADMIRAL_CLASSES: readonly AdmiralClassDef[] = ADMIRALS_DATA.classes;
export const LEGENDARY_ADMIRALS: readonly LegendaryAdmiralDef[] =
  ADMIRALS_DATA.legendary;

const CLASS_BY_ID = new Map<string, AdmiralClassDef>(
  ADMIRAL_CLASSES.map((c) => [c.classId, c])
);
const LEGENDARY_BY_ID = new Map<string, LegendaryAdmiralDef>(
  LEGENDARY_ADMIRALS.map((a) => [a.id, a])
);

function clampInt(
  val: unknown,
  fallback: number,
  min = 0,
  max = ADMIRALS_MAX_NUM
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function cloneAdmiralsConfig(
  cfg: AdmiralsConfig = DEFAULT_ADMIRALS_CONFIG
): AdmiralsConfig {
  return {
    switchOn: Boolean(cfg.switchOn),
    recruitBuffPct: cfg.recruitBuffPct,
    recruitCost: cfg.recruitCost,
    trainingMonthsLegendary: cfg.trainingMonthsLegendary,
    trainingMonthsRecruit: cfg.trainingMonthsRecruit,
  };
}

const admiralsConfigCache = new WeakMap<object, AdmiralsConfig>();

export function sanitizeAdmiralsConfig(
  raw?: Partial<AdmiralsConfig> | null
): AdmiralsConfig {
  const def = DEFAULT_ADMIRALS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneAdmiralsConfig(def);
  }
  const cached = getCachedConfig(admiralsConfigCache, raw);
  if (cached) return cached;
  return setCachedConfig(admiralsConfigCache, raw, {
    switchOn: raw.switchOn !== undefined ? Boolean(raw.switchOn) : def.switchOn,
    recruitBuffPct: clampInt(raw.recruitBuffPct, def.recruitBuffPct, 0, 100),
    recruitCost: clampInt(raw.recruitCost, def.recruitCost, 0, ADMIRALS_MAX_NUM),
    trainingMonthsLegendary: clampInt(
      raw.trainingMonthsLegendary,
      def.trainingMonthsLegendary,
      1,
      ADMIRALS_MAX_NUM
    ),
    trainingMonthsRecruit: clampInt(
      raw.trainingMonthsRecruit,
      def.trainingMonthsRecruit,
      1,
      ADMIRALS_MAX_NUM
    ),
  });
}

export function getAdmiralClassById(
  classId: string | null | undefined
): AdmiralClassDef | undefined {
  if (!classId) return undefined;
  return CLASS_BY_ID.get(classId);
}

export function getLegendaryAdmiralById(
  id: string | null | undefined
): LegendaryAdmiralDef | undefined {
  if (!id) return undefined;
  return LEGENDARY_BY_ID.get(id);
}

export function createInitialPilotAdmiralsState(): PilotAdmiralsState {
  const legendary: PilotAdmiralsState['legendary'] = {};
  for (const leg of LEGENDARY_ADMIRALS) {
    legendary[leg.id] = { fleetId: null };
  }
  return {
    legendary,
    recruits: [],
  };
}

export function sanitizePilotAdmiralsState(
  raw: unknown
): PilotAdmiralsState | undefined {
  if (raw === undefined || raw === null) return undefined;
  const base = createInitialPilotAdmiralsState();
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }
  const obj = raw as Record<string, unknown>;

  if (obj.legendary && typeof obj.legendary === 'object' && !Array.isArray(obj.legendary)) {
    const rawLeg = obj.legendary as Record<string, unknown>;
    for (const leg of LEGENDARY_ADMIRALS) {
      const slot = rawLeg[leg.id];
      if (slot && typeof slot === 'object' && !Array.isArray(slot)) {
        const fid = (slot as Record<string, unknown>).fleetId;
        base.legendary[leg.id] = {
          fleetId:
            typeof fid === 'string' && fid.trim().length > 0 ? fid.trim() : null,
        };
      }
    }
  }

  const recruits: PilotRecruitAdmiral[] = [];
  const seenIds = new Set<string>();
  if (Array.isArray(obj.recruits)) {
    for (const item of obj.recruits) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const r = item as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id.trim() : '';
      const name = typeof r.name === 'string' ? r.name.trim() : '';
      const classId = typeof r.classId === 'string' ? r.classId.trim() : '';
      const faction: FleetFaction | null =
        r.faction === 'ally' || r.faction === 'enemy' ? r.faction : null;
      const fleetId =
        typeof r.fleetId === 'string' && r.fleetId.trim().length > 0
          ? r.fleetId.trim()
          : null;
      if (!id || seenIds.has(id) || !name || !faction || !CLASS_BY_ID.has(classId)) {
        continue;
      }
      seenIds.add(id);
      recruits.push({ id, name, classId, faction, fleetId });
    }
  }
  base.recruits = recruits;

  if (
    obj.counterAttackStacks &&
    typeof obj.counterAttackStacks === 'object' &&
    !Array.isArray(obj.counterAttackStacks)
  ) {
    const stacks: Record<string, number> = {};
    for (const [k, v] of Object.entries(
      obj.counterAttackStacks as Record<string, unknown>
    )) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        stacks[k] = Math.floor(v);
      }
    }
    if (Object.keys(stacks).length > 0) {
      base.counterAttackStacks = stacks;
    }
  }

  if (
    obj.lastTrainingMonthByFleet &&
    typeof obj.lastTrainingMonthByFleet === 'object' &&
    !Array.isArray(obj.lastTrainingMonthByFleet)
  ) {
    const months: Record<string, number> = {};
    for (const [k, v] of Object.entries(
      obj.lastTrainingMonthByFleet as Record<string, unknown>
    )) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        months[k] = Math.floor(v);
      }
    }
    if (Object.keys(months).length > 0) {
      base.lastTrainingMonthByFleet = months;
    }
  }

  return base;
}

// ---------------------------------------------------------------------------
// Resolution & Display Naming
// ---------------------------------------------------------------------------

export interface ResolvedAdmiral {
  id: string;
  name: string;
  classId: string;
  classDef: AdmiralClassDef;
  tier: 'legendary' | 'recruit';
  faction: FleetFaction;
  fleetId: string | null;
  scale: number;
}

export function resolveAdmiralById(
  pilot: Pick<PilotAccount, 'admirals'> | null | undefined,
  admiralId: string | null | undefined,
  rawCfg?: Partial<AdmiralsConfig> | null
): ResolvedAdmiral | null {
  if (!admiralId) return null;
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  const leg = LEGENDARY_BY_ID.get(admiralId);
  if (leg) {
    const classDef = CLASS_BY_ID.get(leg.classId);
    if (!classDef) return null;
    const slot = pilot?.admirals?.legendary?.[leg.id];
    return {
      id: leg.id,
      name: leg.name,
      classId: leg.classId,
      classDef,
      tier: 'legendary',
      faction: 'ally',
      fleetId: slot?.fleetId ?? null,
      scale: 1,
    };
  }

  const rec = pilot?.admirals?.recruits?.find((r) => r.id === admiralId);
  if (rec) {
    const classDef = CLASS_BY_ID.get(rec.classId);
    if (!classDef) return null;
    return {
      id: rec.id,
      name: rec.name,
      classId: rec.classId,
      classDef,
      tier: 'recruit',
      faction: rec.faction,
      fleetId: rec.fleetId,
      scale: cfg.recruitBuffPct / 100,
    };
  }

  // Fallback for synthetic recruit IDs encoding classId (`adm_rec_<faction>_<classId>_<seq>`)
  const m = /^adm_rec_(ally|enemy)_([a-z0-9_]+)_\d+$/i.exec(admiralId);
  if (m) {
    const faction = m[1] as FleetFaction;
    const classDef = CLASS_BY_ID.get(m[2]);
    if (classDef) {
      return {
        id: admiralId,
        name: admiralId,
        classId: classDef.classId,
        classDef,
        tier: 'recruit',
        faction,
        fleetId: null,
        scale: cfg.recruitBuffPct / 100,
      };
    }
  }

  return null;
}

const DEFAULT_RANKS_LOCAL: FleetRanksConfig = {
  vicePer: 50,
  officerPer: 12,
  captainPct: 100,
  vicePct: 90,
  officerPct: 80,
};

function sanitizeRanksLocal(
  raw?: Partial<FleetRanksConfig> | null
): FleetRanksConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_RANKS_LOCAL };
  return {
    vicePer: clampInt(raw.vicePer, DEFAULT_RANKS_LOCAL.vicePer, 1, ADMIRALS_MAX_NUM),
    officerPer: clampInt(
      raw.officerPer,
      DEFAULT_RANKS_LOCAL.officerPer,
      1,
      ADMIRALS_MAX_NUM
    ),
    captainPct: clampInt(raw.captainPct, DEFAULT_RANKS_LOCAL.captainPct, 0, 500),
    vicePct: clampInt(raw.vicePct, DEFAULT_RANKS_LOCAL.vicePct, 0, 500),
    officerPct: clampInt(raw.officerPct, DEFAULT_RANKS_LOCAL.officerPct, 0, 500),
  };
}

function isLeaderInTransitLocal(
  fleet: Pick<Fleet, 'command'> | null | undefined,
  admiralId: string | null | undefined,
  currentDay?: number
): boolean {
  if (!admiralId || !fleet?.command?.transit || fleet.command.transit.length === 0) {
    return false;
  }
  const entry = fleet.command.transit.find((t) => t.admiralId === admiralId);
  if (!entry) return false;
  if (typeof currentDay === 'number' && Number.isFinite(currentDay)) {
    return Math.floor(currentDay) < entry.arriveDay;
  }
  return true;
}

function getFleetSeatCountsLocal(
  fleet: Pick<Fleet, 'pool'>,
  ranks: FleetRanksConfig
): { viceSeats: number; officerSeats: number } {
  const current =
    Math.max(0, Math.floor(fleet.pool.ready)) +
    (Array.isArray(fleet.pool.damagedUntil) ? fleet.pool.damagedUntil.length : 0);
  const maxNonCaptain = Math.max(0, Math.floor(current / 2) - 1);
  const viceSeats = Math.min(
    Math.max(1, Math.floor(current / ranks.vicePer)),
    maxNonCaptain
  );
  const officerSeats = Math.min(
    Math.floor(current / ranks.officerPer),
    Math.max(0, maxNonCaptain - viceSeats)
  );
  return { viceSeats, officerSeats };
}

export function resolveFleetAdmiral(
  pilot:
    | (Pick<PilotAccount, 'admirals'> & { worldClock?: PilotAccount['worldClock'] })
    | null
    | undefined,
  fleet: (Pick<Fleet, 'admiralId'> & { command?: Fleet['command'] }) | null | undefined,
  rawCfg?: Partial<AdmiralsConfig> | null
): ResolvedAdmiral | null {
  if (!fleet?.admiralId) return null;
  if (isLeaderInTransitLocal(fleet, fleet.admiralId, pilot?.worldClock?.worldDay)) {
    return null;
  }
  return resolveAdmiralById(pilot, fleet.admiralId, rawCfg);
}

/**
 * Canonical display format:
 * VI: "Đô đốc <tên> · Chuyên môn: <lớp>" (never "Đô đốc <lớp>")
 * EN: "Admiral <name> · Specialty: <class>"
 */
export function formatAdmiralDisplayName(
  admiral: Pick<ResolvedAdmiral, 'name' | 'classDef'>,
  lang: Language = 'vi'
): string {
  if (lang === 'en') {
    return `Admiral ${admiral.name} · Specialty: ${admiral.classDef.nameEn}`;
  }
  return `Đô đốc ${admiral.name} · Chuyên môn: ${admiral.classDef.nameVi}`;
}

export function getScaledEffectValue(
  eff: AdmiralEffectDef,
  admiral: Pick<ResolvedAdmiral, 'tier' | 'scale'>
): number {
  if (admiral.tier === 'legendary' || eff.noRecruitScale) {
    return eff.value;
  }
  return Number((eff.value * admiral.scale).toFixed(4));
}

// ---------------------------------------------------------------------------
// Phản công (A20) Loss Stack Tracking
// ---------------------------------------------------------------------------

function counterStackKey(faction: FleetFaction, sectorId: string): string {
  return `${faction}:${sectorId}`;
}

export function getCounterAttackStacks(
  pilot: Pick<PilotAccount, 'admirals'> | null | undefined,
  faction: FleetFaction,
  sectorId: string
): number {
  const map = pilot?.admirals?.counterAttackStacks;
  if (!map) return 0;
  const v = map[counterStackKey(faction, sectorId)] ?? 0;
  return typeof v === 'number' && Number.isFinite(v) && v > 0
    ? Math.floor(v)
    : 0;
}

export function recordCounterAttackLoss(
  pilot: PilotAccount,
  faction: FleetFaction,
  sectorId: string
): PilotAccount {
  if (!sectorId) return pilot;
  const curState = pilot.admirals ?? createInitialPilotAdmiralsState();
  const key = counterStackKey(faction, sectorId);
  const prev = getCounterAttackStacks(pilot, faction, sectorId);
  return {
    ...pilot,
    admirals: {
      ...curState,
      counterAttackStacks: {
        ...(curState.counterAttackStacks ?? {}),
        [key]: prev + 1,
      },
    },
  };
}

export function resetCounterAttackStacks(
  pilot: PilotAccount,
  faction: FleetFaction,
  sectorId: string
): PilotAccount {
  if (!sectorId || !pilot.admirals?.counterAttackStacks) return pilot;
  const key = counterStackKey(faction, sectorId);
  if (!(key in pilot.admirals.counterAttackStacks)) return pilot;
  const nextStacks = { ...pilot.admirals.counterAttackStacks };
  delete nextStacks[key];
  return {
    ...pilot,
    admirals: {
      ...pilot.admirals,
      counterAttackStacks:
        Object.keys(nextStacks).length > 0 ? nextStacks : undefined,
    },
  };
}

/**
 * Updates Phản công loss stacks after a battle at `sectorId`:
 * - Losing side gains +1 stack at `sectorId` if it has a `phan_cong` fleet stationed/fighting there.
 * - Winning side resets its stacks at `sectorId` to 0.
 */
export function recordBattleOutcomeForAdmirals(
  pilot: PilotAccount,
  sectorId: string,
  winnerFaction: FleetFaction,
  rawCfg?: Partial<AdmiralsConfig> | null
): PilotAccount {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn || !sectorId) return pilot;
  const loserFaction: FleetFaction = winnerFaction === 'ally' ? 'enemy' : 'ally';

  let nextPilot = resetCounterAttackStacks(pilot, winnerFaction, sectorId);

  const loserFleets = (nextPilot.fleets?.[loserFaction] ?? []).filter(
    (f) =>
      f.locationId === sectorId &&
      (f.status === 'at_base' ||
        f.status === 'capital' ||
        f.status === 'in_battle')
  );
  const hasPhanCongAtBase = loserFleets.some((f) => {
    const adm = resolveFleetAdmiral(nextPilot, f, cfg);
    return adm?.classId === 'phan_cong';
  });
  if (hasPhanCongAtBase) {
    nextPilot = recordCounterAttackLoss(nextPilot, loserFaction, sectorId);
  }
  return nextPilot;
}

// ---------------------------------------------------------------------------
// ITEM 2: Battle Admiral Plan & Round-Based Evaluation
// ---------------------------------------------------------------------------

export interface BattleAdmiralPlan {
  allySideEffects: ActiveBattleAdmiralEffect[];
  enemySideEffects: ActiveBattleAdmiralEffect[];
  allyFleetEffects: Record<string, ActiveBattleAdmiralEffect[]>;
  enemyFleetEffects: Record<string, ActiveBattleAdmiralEffect[]>;
  allyEnemyDebuffs: ActiveBattleAdmiralEffect[]; // debuffs applied TO enemy units
  enemyAllyDebuffs: ActiveBattleAdmiralEffect[]; // debuffs applied TO ally units
  fleetLevelBonusByFleetId: Record<string, number>;
  context: BattleAdmiralContext;
}

function dedupeStrongestEffects(
  list: readonly ActiveBattleAdmiralEffect[]
): ActiveBattleAdmiralEffect[] {
  const bestByKey = new Map<string, ActiveBattleAdmiralEffect>();
  for (const eff of list) {
    const dedupeKey = `${eff.classId}::${eff.scope}::${eff.key}::${eff.when}`;
    const existing = bestByKey.get(dedupeKey);
    if (!existing || Math.abs(eff.value) > Math.abs(existing.value)) {
      bestByKey.set(dedupeKey, eff);
    }
  }
  return Array.from(bestByKey.values());
}

function doesBattleContextMatchWhen(
  when: AdmiralEffectWhen,
  ctx: {
    isPirateBattle: boolean;
    isAssaultEnemyBase: boolean;
    isOurBaseBesieged: boolean;
    isEnemyBaseBesiegedByFleet: boolean;
    hasTwoPlusFleets: boolean;
  }
): boolean {
  switch (when) {
    case 'always':
    case 'round1':
    case 'fromRound:2':
    case 'fromRound:6':
    case 'rounds:1-50':
    case 'fromRound:51':
    case 'firstRounds:10':
      return true;
    case 'vsPirates':
      return ctx.isPirateBattle;
    case 'assaultEnemyBase':
      return ctx.isAssaultEnemyBase;
    case 'ourBaseBesieged':
    case 'ourBaseBesieged:firstRounds:10':
      return ctx.isOurBaseBesieged;
    case 'enemyBaseBesiegedByFleet':
      return ctx.isEnemyBaseBesiegedByFleet;
    case 'twoPlusFleets':
      return ctx.hasTwoPlusFleets;
  }
}

export function doesAdmiralWhenMatchRound(
  when: AdmiralEffectWhen,
  round: number,
  targetIsPirate = false
): boolean {
  const r = Math.max(1, Math.floor(round));
  switch (when) {
    case 'round1':
      return r === 1;
    case 'fromRound:2':
      return r >= 2;
    case 'fromRound:6':
      return r >= 6;
    case 'rounds:1-50':
      return r >= 1 && r <= 50;
    case 'fromRound:51':
      return r >= 51;
    case 'firstRounds:10':
    case 'ourBaseBesieged:firstRounds:10':
      return r >= 1 && r <= 10;
    case 'vsPirates':
      return targetIsPirate;
    default:
      return true;
  }
}

export function computeBattleAdmiralPlan(params: {
  pilot: Pick<PilotAccount, 'baseStates' | 'fleets' | 'admirals'> & {
    worldClock?: PilotAccount['worldClock'];
    taskForces?: PilotAccount['taskForces'];
    secretaries?: PilotAccount['secretaries'];
  };
  sectorId: string;
  battleKind: BattleKind;
  isPirateBattle: boolean;
  allyFleetIds: readonly string[];
  enemyFleetIds: readonly string[];
  adminConfig?: Partial<AdminConfig> | null;
}): BattleAdmiralPlan {
  const cfg = sanitizeAdmiralsConfig(params.adminConfig?.admirals);
  const ranksCfg = sanitizeRanksLocal(params.adminConfig?.fleets?.ranks);
  const currentDay = params.pilot.worldClock?.worldDay;
  const emptyPlan: BattleAdmiralPlan = {
    allySideEffects: [],
    enemySideEffects: [],
    allyFleetEffects: {},
    enemyFleetEffects: {},
    allyEnemyDebuffs: [],
    enemyAllyDebuffs: [],
    fleetLevelBonusByFleetId: {},
    context: {
      allyFleetIds: [...params.allyFleetIds],
      enemyFleetIds: [...params.enemyFleetIds],
      creditBonusPct: 0,
      siegeDamageBonusPct: 0,
    },
  };
  if (!cfg.switchOn) return emptyPlan;

  const sectorFaction = getSectorFaction(params.pilot, params.sectorId);
  const underAttack = Boolean(params.pilot.baseStates?.[params.sectorId]?.underAttack);

  const buildForFaction = (
    faction: FleetFaction,
    fleetIds: readonly string[]
  ) => {
    const ownBaseFaction: BaseFaction = faction === 'ally' ? 'allied' : 'hostile';
    const oppBaseFaction: BaseFaction = faction === 'ally' ? 'hostile' : 'allied';
    const uniqueIds = Array.from(new Set(fleetIds.filter(Boolean)));
    const isAssaultEnemyBase =
      !params.isPirateBattle &&
      ((faction === 'ally' && params.battleKind === 'assault') ||
        (faction === 'enemy' && params.battleKind === 'defend')) &&
      sectorFaction === oppBaseFaction;
    const isOurBaseBesieged =
      !params.isPirateBattle &&
      sectorFaction === ownBaseFaction &&
      (underAttack ||
        (faction === 'ally' && params.battleKind === 'defend') ||
        (faction === 'enemy' && params.battleKind === 'assault'));
    const isEnemyBaseBesiegedByFleet =
      !params.isPirateBattle &&
      sectorFaction === oppBaseFaction &&
      ((faction === 'ally' && params.battleKind === 'assault') ||
        (faction === 'enemy' && params.battleKind === 'defend'));

    const ctx = {
      isPirateBattle: params.isPirateBattle,
      isAssaultEnemyBase,
      isOurBaseBesieged,
      isEnemyBaseBesiegedByFleet,
      hasTwoPlusFleets: uniqueIds.length >= 2,
    };

    const sideRaw: ActiveBattleAdmiralEffect[] = [];
    const oppDebuffRaw: ActiveBattleAdmiralEffect[] = [];
    const fleetMap: Record<string, ActiveBattleAdmiralEffect[]> = {};
    const levelBonus: Record<string, number> = {};
    let creditBonusPct = 0;
    let siegeDamageBonusPct = 0;

    const lossStacks = getCounterAttackStacks(
      params.pilot,
      faction,
      params.sectorId
    );

    const fleetList = params.pilot.fleets?.[faction] ?? [];

    // CMDR-1g ITEM 4: Precompute task-force leader lists for active (or engageEarly) ally task forces
    // participating in this battle. Leader gets captainPct (100%), every other member captain /
    // detachment leader gets vicePct (90%), deduped per class and NEVER double-counted with fleet rule.
    const activeTfLeadersByTfId = new Map<
      string,
      {
        leaders: Array<{ adm: ResolvedAdmiral; pct: number }>;
        leaderIds: Set<string>;
        buffEffectPct: number;
      }
    >();
    if (faction === 'ally' && Array.isArray(params.pilot.taskForces) && params.pilot.taskForces.length > 0) {
      const participatingSet = new Set(uniqueIds);
      for (const tf of params.pilot.taskForces) {
        if (!tf || (tf.status !== 'active' && !tf.engageEarly)) continue;
        const tfFleets = fleetList.filter(
          (f) => f.taskForceId === tf.id && participatingSet.has(f.id)
        );
        if (tfFleets.length === 0) continue;

        const memberCandidates: Array<{
          adm: ResolvedAdmiral;
          isDetachment: boolean;
          seatRank: FleetRank;
          secPrio: number;
          isExtraSecretarySeat?: boolean;
        }> = [];
        const seenCand = new Set<string>();
        const pushCandidate = (
          mf: Fleet,
          admId: string | null | undefined,
          seatRank: FleetRank,
          isExtraSecretarySeat = false
        ) => {
          if (!admId || seenCand.has(admId)) return;
          if (isLeaderInTransitLocal(mf, admId, currentDay)) return;
          const resolved = resolveAdmiralById(params.pilot, admId, cfg);
          if (!resolved) return;
          const secPrio = getLeaderSecretaryPriority(
            params.pilot,
            resolved.id,
            params.adminConfig
          );
          if (isExtraSecretarySeat && secPrio <= 0) return;
          seenCand.add(resolved.id);
          memberCandidates.push({
            adm: resolved,
            isDetachment: Boolean(mf.detachedFrom),
            seatRank,
            secPrio,
            isExtraSecretarySeat,
          });
        };
        for (const mf of tfFleets) {
          const capSeatRank: FleetRank = mf.detachedFrom
            ? mf.detachedFrom.leaderRank === 'vice'
              ? 'vice'
              : 'officer'
            : 'captain';
          pushCandidate(mf, mf.admiralId, capSeatRank, false);
          for (const vId of mf.command?.vices ?? []) {
            pushCandidate(mf, vId, 'vice', true);
          }
          for (const oId of mf.command?.officers ?? []) {
            pushCandidate(mf, oId, 'officer', true);
          }
        }
        if (memberCandidates.length === 0) continue;

        // Effective leader: tf.leaderId (player's manual choice) wins if present among participating members;
        // otherwise A6 priority: secretary (higher level first) > captain > vice > officer > tier > scale.
        let effectiveLeaderId: string | null =
          tf.leaderId && memberCandidates.some((c) => c.adm.id === tf.leaderId)
            ? tf.leaderId
            : null;
        if (!effectiveLeaderId) {
          const seatScore = (r: FleetRank) =>
            r === 'captain' ? 3 : r === 'vice' ? 2 : 1;
          const sorted = [...memberCandidates].sort((a, b) => {
            if (b.secPrio !== a.secPrio) return b.secPrio - a.secPrio;
            const bSeat = seatScore(b.seatRank);
            const aSeat = seatScore(a.seatRank);
            if (bSeat !== aSeat) return bSeat - aSeat;
            const aLeg = a.adm.tier === 'legendary' ? 1 : 0;
            const bLeg = b.adm.tier === 'legendary' ? 1 : 0;
            if (bLeg !== aLeg) return bLeg - aLeg;
            if (b.adm.scale !== a.adm.scale) return b.adm.scale - a.adm.scale;
            if (a.isDetachment !== b.isDetachment) {
              return a.isDetachment ? 1 : -1;
            }
            return a.adm.id.localeCompare(b.adm.id);
          });
          effectiveLeaderId = sorted[0].adm.id;
        }

        const tfLeaders: Array<{ adm: ResolvedAdmiral; pct: number }> = [];
        const tfLeaderIds = new Set<string>();
        for (const cand of memberCandidates) {
          if (cand.isExtraSecretarySeat && cand.adm.id !== effectiveLeaderId) {
            continue;
          }
          const pct =
            cand.adm.id === effectiveLeaderId
              ? ranksCfg.captainPct
              : ranksCfg.vicePct;
          tfLeaders.push({ adm: cand.adm, pct });
          tfLeaderIds.add(cand.adm.id);
        }
        const tfHighestSec = getHighestActiveSecretaryForFleets(
          params.pilot,
          tfFleets,
          params.adminConfig,
          currentDay
        );
        activeTfLeadersByTfId.set(tf.id, {
          leaders: tfLeaders,
          leaderIds: tfLeaderIds,
          buffEffectPct: tfHighestSec?.levelDef.buffEffectPct ?? 0,
        });
      }
    }

    for (const fid of uniqueIds) {
      const fleet = fleetList.find((f) => f.id === fid);
      if (!fleet) continue;
      const trainingBonus = Math.max(0, Math.floor(fleet.gearLevelBonus ?? 0));

      const activeLeaders: Array<{ adm: ResolvedAdmiral; pct: number }> = [];
      const seenLeaderIds = new Set<string>();

      const tfEntry =
        faction === 'ally' && fleet.taskForceId
          ? activeTfLeadersByTfId.get(fleet.taskForceId)
          : undefined;

      if (tfEntry) {
        // CMDR-1g ITEM 4: Use unified task-force leader (captainPct) + other member captains/part leaders (vicePct).
        // Do NOT re-add fleet.admiralId via the fleet's own captain rule.
        for (const entry of tfEntry.leaders) {
          if (seenLeaderIds.has(entry.adm.id)) continue;
          activeLeaders.push(entry);
          seenLeaderIds.add(entry.adm.id);
        }
        if (fleet.command && Array.isArray(fleet.command.vices)) {
          const { viceSeats } = getFleetSeatCountsLocal(fleet, ranksCfg);
          for (let i = 0; i < Math.min(viceSeats, fleet.command.vices.length); i++) {
            const viceId = fleet.command.vices[i];
            if (!viceId || seenLeaderIds.has(viceId)) continue;
            if (isLeaderInTransitLocal(fleet, viceId, currentDay)) continue;
            const viceAdm = resolveAdmiralById(params.pilot, viceId, cfg);
            if (!viceAdm) continue;
            activeLeaders.push({ adm: viceAdm, pct: ranksCfg.vicePct });
            seenLeaderIds.add(viceAdm.id);
          }
        }
      } else {
        // CMDR-1f ITEM 3 & ITEM 4: Collect captain (with own rank % if detachment) + seated vices (officers give nothing unless leading a detachment).
        if (
          fleet.admiralId &&
          !isLeaderInTransitLocal(fleet, fleet.admiralId, currentDay)
        ) {
          const capAdm = resolveAdmiralById(params.pilot, fleet.admiralId, cfg);
          if (capAdm) {
            let capPct = ranksCfg.captainPct;
            if (fleet.detachedFrom) {
              if (fleet.detachedFrom.leaderRank === 'vice') {
                capPct = ranksCfg.vicePct;
              } else if (fleet.detachedFrom.leaderRank === 'officer') {
                capPct = ranksCfg.officerPct;
              }
            }
            activeLeaders.push({ adm: capAdm, pct: capPct });
            seenLeaderIds.add(capAdm.id);
          }
        }

        if (fleet.command && Array.isArray(fleet.command.vices)) {
          const { viceSeats } = getFleetSeatCountsLocal(fleet, ranksCfg);
          for (let i = 0; i < Math.min(viceSeats, fleet.command.vices.length); i++) {
            const viceId = fleet.command.vices[i];
            if (!viceId || seenLeaderIds.has(viceId)) continue;
            if (isLeaderInTransitLocal(fleet, viceId, currentDay)) continue;
            const viceAdm = resolveAdmiralById(params.pilot, viceId, cfg);
            if (!viceAdm) continue;
            activeLeaders.push({ adm: viceAdm, pct: ranksCfg.vicePct });
            seenLeaderIds.add(viceAdm.id);
          }
        }
      }

      if (activeLeaders.length === 0) {
        if (trainingBonus > 0) levelBonus[fid] = trainingBonus;
        continue;
      }

      const ownFleetEffects: ActiveBattleAdmiralEffect[] = [];
      const bestLevelPlusByClass = new Map<string, number>();

      // SEC-ALL A2/A3/A4: Highest active 'with_fleet' secretary raises officer buff strength
      const secBuffEffectPct = tfEntry
        ? tfEntry.buffEffectPct
        : faction === 'ally'
          ? getHighestActiveSecretaryForFleet(
              params.pilot,
              fleet,
              params.adminConfig,
              currentDay
            )?.levelDef.buffEffectPct ?? 0
          : 0;
      const secBuffMult = secBuffEffectPct > 0 ? 1 + secBuffEffectPct / 100 : 1;

      for (const { adm, pct } of activeLeaders) {
        const rankMult = pct / 100;
        if (rankMult <= 0) continue;

        for (const eff of adm.classDef.effects) {
          if (!doesBattleContextMatchWhen(eff.when, ctx)) continue;

          let val = getScaledEffectValue(eff, adm);
          const totalMult =
            eff.key === 'gearLevelGrowthMonths' || eff.key === 'hideMoveBelowIntel'
              ? rankMult
              : rankMult * secBuffMult;
          if (totalMult !== 1) {
            val = Number((val * totalMult).toFixed(4));
          }
          let stacksApplied: number | undefined;
          if (eff.stack) {
            const capped = Math.min(eff.stack.max, lossStacks);
            if (capped <= 0) continue;
            val = Number((val * capped).toFixed(4));
            stacksApplied = capped;
          }

          if (eff.key === 'fleetGearLevelPlus') {
            const lvAdd = Math.max(0, Math.round(val));
            const prevLv = bestLevelPlusByClass.get(adm.classId) ?? 0;
            if (lvAdd > prevLv) {
              bestLevelPlusByClass.set(adm.classId, lvAdd);
            }
            continue;
          }
          if (eff.key === 'creditRewardPct') {
            creditBonusPct = Math.max(creditBonusPct, val);
            continue;
          }
          if (eff.key === 'siegeDamagePct') {
            siegeDamageBonusPct = Math.max(siegeDamageBonusPct, val);
            continue;
          }
          if (
            eff.key === 'enemyShieldRegenPct' ||
            eff.key === 'enemySpeedPct'
          ) {
            const mappedKey =
              eff.key === 'enemyShieldRegenPct' ? 'shieldRegenPct' : 'speedPct';
            oppDebuffRaw.push({
              classId: adm.classId,
              key: mappedKey,
              value: val,
              when: eff.when,
              sourceAdmiralId: adm.id,
              scope: 'side',
              ...(stacksApplied !== undefined ? { stacks: stacksApplied } : {}),
            });
            continue;
          }

          if (eff.scope === 'side') {
            sideRaw.push({
              classId: adm.classId,
              key: eff.key,
              value: val,
              when: eff.when,
              sourceAdmiralId: adm.id,
              scope: 'side',
              ...(stacksApplied !== undefined ? { stacks: stacksApplied } : {}),
            });
          } else if (eff.scope === 'fleet') {
            if (
              eff.key === 'atkPct' ||
              eff.key === 'defPct' ||
              eff.key === 'hpPct' ||
              eff.key === 'shieldPct' ||
              eff.key === 'evaPct' ||
              eff.key === 'speedPct' ||
              eff.key === 'accuracyPct' ||
              eff.key === 'critPct' ||
              eff.key === 'critDmgPct' ||
              eff.key === 'maxShieldPct' ||
              eff.key === 'shieldRegenPct' ||
              eff.key === 'spStartPct'
            ) {
              ownFleetEffects.push({
                classId: adm.classId,
                key: eff.key,
                value: val,
                when: eff.when,
                sourceAdmiralId: adm.id,
                scope: 'fleet',
                ...(stacksApplied !== undefined ? { stacks: stacksApplied } : {}),
              });
            }
          }
        }
      }

      let totalLevelBonus = trainingBonus;
      for (const lv of bestLevelPlusByClass.values()) {
        totalLevelBonus += lv;
      }
      if (totalLevelBonus > 0) {
        levelBonus[fid] = totalLevelBonus;
      }
      if (ownFleetEffects.length > 0) {
        fleetMap[fid] = dedupeStrongestEffects(ownFleetEffects);
      }
    }

    return {
      sideEffects: dedupeStrongestEffects(sideRaw),
      oppDebuffs: dedupeStrongestEffects(oppDebuffRaw),
      fleetMap,
      levelBonus,
      creditBonusPct,
      siegeDamageBonusPct,
    };
  };

  const ally = buildForFaction('ally', params.allyFleetIds);
  const enemy = buildForFaction('enemy', params.enemyFleetIds);

  return {
    allySideEffects: ally.sideEffects,
    enemySideEffects: enemy.sideEffects,
    allyFleetEffects: ally.fleetMap,
    enemyFleetEffects: enemy.fleetMap,
    allyEnemyDebuffs: ally.oppDebuffs,
    enemyAllyDebuffs: enemy.oppDebuffs,
    fleetLevelBonusByFleetId: {
      ...ally.levelBonus,
      ...enemy.levelBonus,
    },
    context: {
      allyFleetIds: Array.from(new Set(params.allyFleetIds)),
      enemyFleetIds: Array.from(new Set(params.enemyFleetIds)),
      creditBonusPct: ally.creditBonusPct,
      siegeDamageBonusPct: ally.siegeDamageBonusPct,
    },
  };
}

export interface UnitAdmiralRoundMods {
  atkPct: number;
  defPct: number;
  evaAdd: number;
  speedPct: number;
  critChanceAdd: number;
  critDmgPct: number;
  accuracyAdd: number;
  maxShieldPct: number;
  shieldRegenPct: number;
}

/**
 * Evaluates active BR-20 admiral effects for a specific `CombatUnit` at `round`.
 * Static battle-start stats (`hpPct`, `shieldPct`, `spStartPct`, `always` `defPct`/`evaPct`/
 * `accuracyPct`/`critPct`/`critDmgPct`/`speedPct`) are separated via `includeBakedStatic`
 * so combat formulas never double-apply while tests can inspect full effective mods cleanly.
 */
export function getUnitAdmiralRoundMods(
  unit: Pick<CombatUnit, 'admiralEffects'>,
  round: number,
  targetIsPirate = true,
  opts?: { dynamicOnly?: boolean }
): UnitAdmiralRoundMods {
  const out: UnitAdmiralRoundMods = {
    atkPct: 0,
    defPct: 0,
    evaAdd: 0,
    speedPct: 0,
    critChanceAdd: 0,
    critDmgPct: 0,
    accuracyAdd: 0,
    maxShieldPct: 0,
    shieldRegenPct: 0,
  };
  const effects = unit.admiralEffects;
  if (!Array.isArray(effects) || effects.length === 0) return out;

  const dynamicOnly = Boolean(opts?.dynamicOnly);
  for (const eff of effects) {
    if (!doesAdmiralWhenMatchRound(eff.when, round, targetIsPirate)) continue;
    const isRoundGated =
      eff.when === 'round1' ||
      eff.when === 'fromRound:2' ||
      eff.when === 'fromRound:6' ||
      eff.when === 'rounds:1-50' ||
      eff.when === 'fromRound:51' ||
      eff.when === 'firstRounds:10' ||
      eff.when === 'ourBaseBesieged:firstRounds:10';
    // When dynamicOnly=true, skip stats already baked into `unit.derived` at battle start.
    // Note: `atkPct` and `maxShieldPct` and `shieldRegenPct` are ALWAYS evaluated dynamically
    // (never baked into `derived.attackPower`), so they always apply here!
    if (
      dynamicOnly &&
      !isRoundGated &&
      eff.key !== 'atkPct' &&
      eff.key !== 'maxShieldPct' &&
      eff.key !== 'shieldRegenPct'
    ) {
      continue;
    }

    switch (eff.key) {
      case 'atkPct':
        out.atkPct += eff.value;
        break;
      case 'defPct':
        out.defPct += eff.value;
        break;
      case 'evaPct':
        out.evaAdd += eff.value;
        break;
      case 'speedPct':
        out.speedPct += eff.value;
        break;
      case 'critPct':
        out.critChanceAdd += eff.value;
        break;
      case 'critDmgPct':
        out.critDmgPct += eff.value;
        break;
      case 'accuracyPct':
        out.accuracyAdd += eff.value;
        break;
      case 'maxShieldPct':
        out.maxShieldPct += eff.value;
        break;
      case 'shieldRegenPct':
        out.shieldRegenPct += eff.value;
        break;
    }
  }
  return out;
}

/**
 * Applies battle-start admiral effects from `plan` onto a `CombatUnit`:
 * - Collects `side` effects for the unit's side + opponent debuffs + (if unit belongs to a fleet)
 *   that fleet's `fleet`-scoped effects.
 * - Bakes static `'always'` non-ATK stats into `unit.derived` (`maxHp`, `maxShield`, `maxSp`,
 *   `defenseRating`, `dodgeChance`, `speed`, `critChance`, `critDamagePct`, `accuracyPct`).
 * - Stores the full deduplicated `admiralEffects` array on the unit for round-based & ATK evaluation.
 */
export function applyBattleAdmiralEffectsToUnit(
  unit: CombatUnit,
  plan: BattleAdmiralPlan
): CombatUnit {
  const side: CombatSide = unit.side;
  const sideEffects =
    side === 'ally' ? plan.allySideEffects : plan.enemySideEffects;
  const oppDebuffs =
    side === 'ally' ? plan.enemyAllyDebuffs : plan.allyEnemyDebuffs;
  const fleetEffects =
    unit.forceGroup === 'fleet' && unit.fleetId
      ? (side === 'ally'
          ? plan.allyFleetEffects[unit.fleetId]
          : plan.enemyFleetEffects[unit.fleetId]) ?? []
      : [];

  const combined = [...sideEffects, ...oppDebuffs, ...fleetEffects];
  if (combined.length === 0) return unit;

  let hpPct = 0;
  let shieldPct = 0;
  let spStartPct = 0;
  let defPct = 0;
  let evaAdd = 0;
  let speedPct = 0;
  let accuracyAdd = 0;
  let critAdd = 0;
  let critDmgAdd = 0;
  let round1MaxShieldPct = 0;
  let hasRoundShieldCapShift = false;

  for (const eff of combined) {
    const isRoundGated =
      eff.when === 'round1' ||
      eff.when === 'fromRound:2' ||
      eff.when === 'fromRound:6' ||
      eff.when === 'rounds:1-50' ||
      eff.when === 'fromRound:51' ||
      eff.when === 'firstRounds:10' ||
      eff.when === 'ourBaseBesieged:firstRounds:10';

    if (eff.key === 'maxShieldPct') {
      hasRoundShieldCapShift = true;
      if (doesAdmiralWhenMatchRound(eff.when, 1, true)) {
        round1MaxShieldPct += eff.value;
      }
      continue;
    }
    if (isRoundGated) continue;

    switch (eff.key) {
      case 'hpPct':
        hpPct += eff.value;
        break;
      case 'shieldPct':
        shieldPct += eff.value;
        break;
      case 'spStartPct':
        spStartPct += eff.value;
        break;
      case 'defPct':
        defPct += eff.value;
        break;
      case 'evaPct':
        evaAdd += eff.value;
        break;
      case 'speedPct':
        speedPct += eff.value;
        break;
      case 'accuracyPct':
        accuracyAdd += eff.value;
        break;
      case 'critPct':
        critAdd += eff.value;
        break;
      case 'critDmgPct':
        critDmgAdd += eff.value;
        break;
    }
  }

  const baseMaxHp =
    hpPct !== 0
      ? Math.max(1, Math.round(unit.derived.maxHp * (1 + hpPct / 100)))
      : unit.derived.maxHp;
  const preRoundMaxShield =
    shieldPct !== 0
      ? Math.max(0, Math.round(unit.derived.maxShield * (1 + shieldPct / 100)))
      : unit.derived.maxShield;
  const nextMaxShield =
    round1MaxShieldPct !== 0
      ? Math.max(
          0,
          Math.round(preRoundMaxShield * (1 + round1MaxShieldPct / 100))
        )
      : preRoundMaxShield;
  const nextMaxSp =
    spStartPct !== 0
      ? Math.max(1, Math.round(unit.derived.maxSp * (1 + spStartPct / 100)))
      : unit.derived.maxSp;
  const nextDef =
    defPct !== 0
      ? Math.max(
          0,
          Math.round(unit.derived.defenseRating * Math.max(0.1, 1 + defPct / 100))
        )
      : unit.derived.defenseRating;
  const nextDodge =
    evaAdd !== 0
      ? Math.max(0, Number((unit.derived.dodgeChance + evaAdd).toFixed(2)))
      : unit.derived.dodgeChance;
  const nextSpeed =
    speedPct !== 0
      ? Math.max(
          1,
          Math.round(unit.derived.speed * Math.max(0.1, 1 + speedPct / 100))
        )
      : unit.derived.speed;
  const nextCritChance =
    critAdd !== 0
      ? Math.max(0, Number((unit.derived.critChance + critAdd).toFixed(2)))
      : unit.derived.critChance;
  const nextCritDmgPct =
    critDmgAdd !== 0
      ? (unit.derived.critDamagePct ?? 0) + critDmgAdd
      : unit.derived.critDamagePct;
  const nextAccuracy =
    accuracyAdd !== 0
      ? Math.max(0, Math.min(100, (unit.accuracyPct ?? 0) + accuracyAdd))
      : unit.accuracyPct;

  const hpScale = unit.derived.maxHp > 0 ? baseMaxHp / unit.derived.maxHp : 1;
  const shScale =
    unit.derived.maxShield > 0 ? nextMaxShield / unit.derived.maxShield : 1;
  const spScale = unit.derived.maxSp > 0 ? nextMaxSp / unit.derived.maxSp : 1;

  return {
    ...unit,
    accuracyPct: nextAccuracy,
    derived: {
      ...unit.derived,
      maxHp: baseMaxHp,
      maxShield: nextMaxShield,
      maxSp: nextMaxSp,
      defenseRating: nextDef,
      dodgeChance: nextDodge,
      speed: nextSpeed,
      critChance: nextCritChance,
      ...(nextCritDmgPct !== undefined ? { critDamagePct: nextCritDmgPct } : {}),
    },
    hp:
      hpPct !== 0
        ? Math.max(1, Math.min(baseMaxHp, Math.round(unit.hp * hpScale)))
        : unit.hp,
    shield:
      shieldPct !== 0 || round1MaxShieldPct !== 0
        ? Math.max(0, Math.min(nextMaxShield, Math.round(unit.shield * shScale)))
        : unit.shield,
    sp:
      spStartPct !== 0
        ? Math.max(0, Math.min(nextMaxSp, Math.round(unit.sp * spScale)))
        : unit.sp,
    admiralEffects: combined,
    ...(hasRoundShieldCapShift
      ? { baseMaxShieldBeforeRoundMod: preRoundMaxShield }
      : {}),
  };
}

/**
 * Updates `derived.maxShield` (and clamps `shield`) when a round-dependent shield cap shift
 * occurs (e.g. A08 Lá chắn năng lượng switching from +10% in rounds 1-50 to -10% from round 51).
 */
export function syncUnitRoundShieldCapForAdmiral(
  unit: CombatUnit,
  round: number
): CombatUnit {
  if (unit.baseMaxShieldBeforeRoundMod === undefined) return unit;
  const mods = getUnitAdmiralRoundMods(unit, round, true, { dynamicOnly: true });
  const targetMax = Math.max(
    0,
    Math.round(unit.baseMaxShieldBeforeRoundMod * (1 + mods.maxShieldPct / 100))
  );
  if (targetMax === unit.derived.maxShield) return unit;
  return {
    ...unit,
    derived: {
      ...unit.derived,
      maxShield: targetMax,
    },
    shield: Math.min(unit.shield, targetMax),
  };
}

// ---------------------------------------------------------------------------
// Non-Battle Scope Helpers: Nation Intel, Bóng ma Hiding, Base, Recovery, Travel
// ---------------------------------------------------------------------------

function bfsDistanceUpTo(
  startId: string,
  targetId: string,
  maxDist: number
): number | null {
  if (startId === targetId) return 0;
  const visited = new Set<string>([startId]);
  const queue: Array<{ id: string; dist: number }> = [{ id: startId, dist: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.dist >= maxDist) continue;
    for (const nb of neighbours(cur.id)) {
      if (nb === targetId) return cur.dist + 1;
      if (!visited.has(nb)) {
        visited.add(nb);
        queue.push({ id: nb, dist: cur.dist + 1 });
      }
    }
  }
  return null;
}

/**
 * BR-20 Trinh sát (A18): returns nation-scoped intel bonus (+2 within 1 hop, +1 within 2 hops)
 * on `sectorId` from any allied fleet posted at an own base (deduplicated: strongest kept).
 */
export function getAdmiralIntelBonusForSector(
  pilot: Pick<PilotAccount, 'baseStates' | 'fleets' | 'admirals'>,
  sectorId: string,
  rawCfg?: Partial<AdmiralsConfig> | null
): number {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  const allyFleets = pilot.fleets?.ally ?? [];
  if (allyFleets.length === 0) return 0;

  let bestBonus = 0;
  for (const fleet of allyFleets) {
    if (fleet.status !== 'at_base' && fleet.status !== 'capital') continue;
    if (!fleet.locationId || getSectorFaction(pilot, fleet.locationId) !== 'allied') {
      continue;
    }
    const adm = resolveFleetAdmiral(pilot, fleet, cfg);
    if (!adm) continue;
    const eff1 = adm.classDef.effects.find((e) => e.key === 'intelRange1Plus');
    const eff2 = adm.classDef.effects.find((e) => e.key === 'intelRange2Plus');
    if (!eff1 && !eff2) continue;

    const dist = bfsDistanceUpTo(fleet.locationId, sectorId, 2);
    if (dist === null || dist <= 0) continue;
    if (dist === 1 && eff1) {
      const bonus = Math.floor(getScaledEffectValue(eff1, adm));
      bestBonus = Math.max(bestBonus, bonus);
    } else if (dist === 2 && eff2) {
      const bonus = Math.floor(getScaledEffectValue(eff2, adm));
      bestBonus = Math.max(bestBonus, bonus);
    }
  }
  return bestBonus;
}

/**
 * BR-20 Bóng ma (A13): returns true if `fleet`'s movement is hidden from an observer
 * whose intel level is `observerIntelLevel` (< 3). Works symmetrically for both factions.
 */
export function isFleetMovementHiddenByAdmiral(
  fleet: Pick<Fleet, 'admiralId'>,
  pilot: Pick<PilotAccount, 'admirals'> | null | undefined,
  observerIntelLevel: number,
  rawCfg?: Partial<AdmiralsConfig> | null
): boolean {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn) return false;
  const adm = resolveFleetAdmiral(pilot, fleet, cfg);
  if (!adm) return false;
  const eff = adm.classDef.effects.find((e) => e.key === 'hideMoveBelowIntel');
  if (!eff) return false;
  return observerIntelLevel < eff.value;
}

export interface BaseAdmiralMods {
  baseSiegeRegenPct: number;
  baseBuildSpeedPct: number;
  baseRepairPct: number;
  siKhiRankPerWin: number;
  truyQuetRankBonusPct: number;
  supplyUsePct: number;
  chiVienSupplyPct: number;
}

/**
 * Base-scoped admiral buffs from fleets stationed at `sectorId` (deduplicated per class, strongest kept).
 */
export function getBaseAdmiralMods(
  pilot:
    | (Pick<PilotAccount, 'fleets' | 'admirals'> &
        Partial<Pick<PilotAccount, 'baseStates'>>)
    | null
    | undefined,
  sectorId: string,
  factionOrCfg?: FleetFaction | Partial<AdmiralsConfig> | null,
  rawCfg?: Partial<AdmiralsConfig> | null
): BaseAdmiralMods {
  const zero: BaseAdmiralMods = {
    baseSiegeRegenPct: 0,
    baseBuildSpeedPct: 0,
    baseRepairPct: 0,
    siKhiRankPerWin: 0,
    truyQuetRankBonusPct: 0,
    supplyUsePct: 0,
    chiVienSupplyPct: 0,
  };
  const explicitFaction =
    factionOrCfg === 'ally' || factionOrCfg === 'enemy'
      ? factionOrCfg
      : undefined;
  const resolvedCfgInput =
    explicitFaction !== undefined
      ? rawCfg
      : (factionOrCfg as Partial<AdmiralsConfig> | null | undefined) ?? rawCfg;
  const cfg = sanitizeAdmiralsConfig(resolvedCfgInput);
  if (!cfg.switchOn || !pilot?.fleets || !sectorId) return zero;

  const faction: FleetFaction =
    explicitFaction ??
    (pilot.baseStates && getSectorFaction(pilot as Pick<PilotAccount, 'baseStates'>, sectorId) === 'hostile'
      ? 'enemy'
      : 'ally');

  const posted = (pilot.fleets[faction] ?? []).filter(
    (f) =>
      f.locationId === sectorId &&
      (f.status === 'at_base' || f.status === 'capital')
  );
  if (posted.length === 0) return zero;

  const bestByKey = new Map<string, number>();
  for (const fleet of posted) {
    const adm = resolveFleetAdmiral(pilot, fleet, cfg);
    if (!adm) continue;
    for (const eff of adm.classDef.effects) {
      if (
        eff.key !== 'baseSiegeRegenPct' &&
        eff.key !== 'baseBuildSpeedPct' &&
        eff.key !== 'baseRepairPct' &&
        eff.key !== 'siKhiRankPerWin' &&
        eff.key !== 'truyQuetRankBonusPct' &&
        eff.key !== 'supplyUsePct' &&
        eff.key !== 'chiVienSupplyPct'
      ) {
        continue;
      }
      const val = getScaledEffectValue(eff, adm);
      const dk = `${adm.classId}::${eff.key}`;
      const prev = bestByKey.get(dk);
      if (prev === undefined || Math.abs(val) > Math.abs(prev)) {
        bestByKey.set(dk, val);
      }
    }
  }

  for (const [dk, val] of bestByKey.entries()) {
    const key = dk.split('::')[1];
    switch (key) {
      case 'baseSiegeRegenPct':
        zero.baseSiegeRegenPct += val;
        break;
      case 'baseBuildSpeedPct':
        zero.baseBuildSpeedPct += val;
        break;
      case 'baseRepairPct':
        zero.baseRepairPct += val;
        break;
      case 'siKhiRankPerWin':
        zero.siKhiRankPerWin += val;
        break;
      case 'truyQuetRankBonusPct':
        zero.truyQuetRankBonusPct += val;
        break;
      case 'supplyUsePct':
        zero.supplyUsePct += val;
        break;
      case 'chiVienSupplyPct':
        zero.chiVienSupplyPct += val;
        break;
    }
  }

  return zero;
}

export interface FleetRecoveryAdmiralMods {
  gearRepairSpeedPct: number;
  pilotRestPct: number;
  supplyUsePct: number;
}

export function getFleetRecoveryAdmiralMods(
  pilot: Pick<PilotAccount, 'admirals'> | null | undefined,
  fleet: Pick<Fleet, 'admiralId'>,
  rawCfg?: Partial<AdmiralsConfig> | null
): FleetRecoveryAdmiralMods {
  const out: FleetRecoveryAdmiralMods = {
    gearRepairSpeedPct: 0,
    pilotRestPct: 0,
    supplyUsePct: 0,
  };
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn) return out;
  const adm = resolveFleetAdmiral(pilot, fleet, cfg);
  if (!adm) return out;
  for (const eff of adm.classDef.effects) {
    const val = getScaledEffectValue(eff, adm);
    if (eff.key === 'gearRepairSpeedPct') out.gearRepairSpeedPct += val;
    if (eff.key === 'pilotRestPct') out.pilotRestPct += val;
    if (eff.key === 'supplyUsePct') out.supplyUsePct += val;
  }
  return out;
}

/**
 * BR-20 Thống soái (A04): rally travel day reduction (-1 day for legendary, -0.5 for recruit)
 * when rallying/recalling a fleet to capital.
 */
export function getRallyDaysDeltaForFaction(
  pilot: Pick<PilotAccount, 'fleets' | 'admirals'> | null | undefined,
  faction: FleetFaction,
  rawCfg?: Partial<AdmiralsConfig> | null
): number {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn || !pilot?.fleets) return 0;
  let bestDelta = 0;
  for (const fleet of pilot.fleets[faction] ?? []) {
    const adm = resolveFleetAdmiral(pilot, fleet, cfg);
    if (!adm) continue;
    const eff = adm.classDef.effects.find((e) => e.key === 'rallyDaysDelta');
    if (!eff) continue;
    const val = getScaledEffectValue(eff, adm);
    if (Math.abs(val) > Math.abs(bestDelta)) {
      bestDelta = val;
    }
  }
  return bestDelta;
}

/**
 * Provider registered into BR-19 `travel.ts` (`registerTravelModsProvider`):
 * Thần tốc (A10 Rin Kisaragi): -1 day per flight hop (min 1) and sub-gate factor x1.5 (recruit: -0.5 / x1.25).
 */
export function computeFleetTravelAdmiralMods(
  unit?: TravelUnitLike | null,
  pilot?: Pick<PilotAccount, 'admirals'> | null,
  adminConfig?: Partial<AdminConfig> | null
): Partial<FleetTravelMods> {
  const cfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  if (!cfg.switchOn || !unit?.admiralId) {
    return { perHopDays: 0, subGateFactorPlus: 0, subGateFactorMult: 1 };
  }
  const adm = resolveAdmiralById(pilot, unit.admiralId, cfg);
  if (!adm) {
    return { perHopDays: 0, subGateFactorPlus: 0, subGateFactorMult: 1 };
  }
  let perHopDays = 0;
  let subGateFactorMult = 1;
  for (const eff of adm.classDef.effects) {
    const val = getScaledEffectValue(eff, adm);
    if (eff.key === 'travelDaysPerHopDelta') {
      perHopDays += val;
    } else if (eff.key === 'subGateFactorBonusPct') {
      subGateFactorMult *= 1 + val / 100;
    }
  }
  return { perHopDays, subGateFactorPlus: 0, subGateFactorMult };
}

// Register into BR-19 travel engine immediately on module load.
registerTravelModsProvider(computeFleetTravelAdmiralMods);

// ---------------------------------------------------------------------------
// ITEM 3: Assignment, Recruitment, Auto-Assign & Starting Admirals
// ---------------------------------------------------------------------------

export function getEffectiveAdmiralRecruitCost(
  pilot: Pick<PilotAccount, 'nationBuffs' | 'nationPolicies' | 'enemyFaction'>,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const cfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  const baseCost = Math.max(0, Math.floor(cfg.recruitCost));
  if (baseCost <= 0) return 0;

  // Hỗ trợ QG recruit cost reduction (negative %)
  const supportPct = getSupportRecruitCostPct(
    pilot,
    'allied',
    adminConfig?.nationBuffs
  );
  // Active nation policy recruit cost reductions (negative %)
  let policyPct = 0;
  const activePolicies = getActivePolicyEntriesForSide(
    pilot,
    'allied',
    adminConfig?.nation
  );
  for (const entry of activePolicies) {
    for (const eff of entry.def.effects) {
      if (
        (eff.key === 'recruitCostPct' || eff.key === 'recruitPct') &&
        typeof eff.value === 'number' &&
        Number.isFinite(eff.value)
      ) {
        policyPct += eff.value;
      }
    }
  }

  const totalPct = supportPct + policyPct;
  if (totalPct === 0) return baseCost;
  return Math.max(
    1,
    Math.round(
      applyReductionFloor(baseCost, totalPct, adminConfig?.nationBuffs)
    )
  );
}

export interface AdmiralActionResult {
  ok: boolean;
  reason?:
    | 'disabled'
    | 'not_found'
    | 'invalid_class'
    | 'wrong_faction'
    | 'insufficient_fund';
  pilot: PilotAccount;
  admiralId?: string;
  costPaid?: number;
  displayName?: string;
}

export function ensurePilotAdmirals(pilot: PilotAccount): PilotAdmiralsState {
  if (pilot.admirals) {
    return {
      legendary: { ...pilot.admirals.legendary },
      recruits: pilot.admirals.recruits.map((r) => ({ ...r })),
      ...(pilot.admirals.counterAttackStacks
        ? { counterAttackStacks: { ...pilot.admirals.counterAttackStacks } }
        : {}),
      ...(pilot.admirals.lastTrainingMonthByFleet
        ? {
            lastTrainingMonthByFleet: {
              ...pilot.admirals.lastTrainingMonthByFleet,
            },
          }
        : {}),
    };
  }
  return createInitialPilotAdmiralsState();
}

function stripAdmiralFromFleet(fleet: Fleet, admiralId: string): Fleet {
  let changed = false;
  let nextAdmiralId = fleet.admiralId;
  if (nextAdmiralId === admiralId) {
    nextAdmiralId = null;
    changed = true;
  }
  let nextCommand = fleet.command;
  if (nextCommand) {
    let cmdChanged = false;
    const nextVices = nextCommand.vices.map((id) => {
      if (id === admiralId) {
        cmdChanged = true;
        return null;
      }
      return id;
    });
    const nextOfficers = nextCommand.officers.map((id) => {
      if (id === admiralId) {
        cmdChanged = true;
        return null;
      }
      return id;
    });
    const nextReserve = nextCommand.reserve.filter((id) => {
      if (id === admiralId) {
        cmdChanged = true;
        return false;
      }
      return true;
    });
    const nextTransit = nextCommand.transit?.filter((t) => {
      if (t.admiralId === admiralId) {
        cmdChanged = true;
        return false;
      }
      return true;
    });
    if (cmdChanged) {
      changed = true;
      nextCommand = {
        vices: nextVices,
        officers: nextOfficers,
        reserve: nextReserve,
        ...(nextTransit && nextTransit.length > 0 ? { transit: nextTransit } : {}),
      };
    }
  }
  if (!changed) return fleet;
  return {
    ...fleet,
    admiralId: nextAdmiralId,
    ...(nextCommand !== undefined ? { command: nextCommand } : {}),
  };
}

function setAdmiralFleetBinding(
  admState: PilotAdmiralsState,
  admiralId: string,
  fleetId: string | null
): void {
  if (admState.legendary[admiralId]) {
    admState.legendary[admiralId] = { fleetId };
  } else {
    const rec = admState.recruits.find((r) => r.id === admiralId);
    if (rec) rec.fleetId = fleetId;
  }
}

export function assignAdmiral(
  pilot: PilotAccount,
  fleetId: string,
  admiralId: string,
  rawCfg?: Partial<AdmiralsConfig> | null
): AdmiralActionResult {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn) return { ok: false, reason: 'disabled', pilot };
  if (!pilot.fleets) return { ok: false, reason: 'not_found', pilot };

  const allyIdx = pilot.fleets.ally.findIndex((f) => f.id === fleetId);
  const enemyIdx =
    allyIdx === -1 ? pilot.fleets.enemy.findIndex((f) => f.id === fleetId) : -1;
  if (allyIdx === -1 && enemyIdx === -1) {
    return { ok: false, reason: 'not_found', pilot };
  }
  const faction: FleetFaction = allyIdx !== -1 ? 'ally' : 'enemy';

  const admState = ensurePilotAdmirals(pilot);
  const resolved = resolveAdmiralById({ admirals: admState }, admiralId, cfg);
  if (!resolved) return { ok: false, reason: 'not_found', pilot };
  if (resolved.faction !== faction) {
    return { ok: false, reason: 'wrong_faction', pilot };
  }

  const targetBefore = pilot.fleets[faction].find((f) => f.id === fleetId);
  const oldAdmiralOnTarget = targetBefore?.admiralId ?? null;

  // Clear previous seat of `admiralId` from ALL fleets (captain, vice, officer, reserve, transit)
  const cleanAll = (list: Fleet[]) =>
    list.map((f) => {
      const stripped = stripAdmiralFromFleet(f, admiralId);
      if (stripped.id === fleetId) {
        return { ...stripped, admiralId };
      }
      return stripped;
    });

  const nextAlly = cleanAll(pilot.fleets.ally);
  const nextEnemy = cleanAll(pilot.fleets.enemy);

  if (oldAdmiralOnTarget && oldAdmiralOnTarget !== admiralId) {
    setAdmiralFleetBinding(admState, oldAdmiralOnTarget, null);
  }
  setAdmiralFleetBinding(admState, admiralId, fleetId);

  return {
    ok: true,
    admiralId,
    displayName: formatAdmiralDisplayName(resolved, 'vi'),
    pilot: pruneOrphanSecretaries({
      ...pilot,
      fleets: {
        ...pilot.fleets,
        ally: nextAlly,
        enemy: nextEnemy,
      },
      admirals: admState,
    }),
  };
}

export interface FleetLeaderActionResult {
  ok: boolean;
  reason?:
    | 'disabled'
    | 'not_found'
    | 'wrong_faction'
    | 'captain_required'
    | 'recruit_only'
    | 'invalid_seat';
  pilot: PilotAccount;
  admiralId?: string | null;
}

/**
 * CMDR-1f ITEM 2: Assigns or unseats a fleet leader (`captain` | `vice` | `officer`).
 * - Captain (`fleet.admiralId`) is required and cannot be cleared to `null`.
 * - Officers are recruit-only (`resolved.tier !== 'legendary'`).
 * - Enforces global 1-seat uniqueness across all fleets (clears any prior seat/reserve/transit).
 */
export function assignFleetLeader(
  pilot: PilotAccount,
  fleetId: string,
  rank: FleetRank,
  seat: number,
  admiralId: string | null,
  adminConfig?: Partial<AdminConfig> | null
): FleetLeaderActionResult {
  const admCfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  if (!admCfg.switchOn) return { ok: false, reason: 'disabled', pilot };
  if (!pilot.fleets) return { ok: false, reason: 'not_found', pilot };

  const allyFleet = pilot.fleets.ally.find((f) => f.id === fleetId);
  const enemyFleet = allyFleet
    ? undefined
    : pilot.fleets.enemy.find((f) => f.id === fleetId);
  const targetFleet = allyFleet ?? enemyFleet;
  if (!targetFleet) return { ok: false, reason: 'not_found', pilot };
  const faction: FleetFaction = allyFleet ? 'ally' : 'enemy';

  const ranksCfg = sanitizeRanksLocal(adminConfig?.fleets?.ranks);
  const { viceSeats, officerSeats } = getFleetSeatCountsLocal(targetFleet, ranksCfg);
  const safeSeat = Math.floor(seat);

  if (rank === 'captain') {
    if (!admiralId) {
      return { ok: false, reason: 'captain_required', pilot };
    }
    const res = assignAdmiral(pilot, fleetId, admiralId, admCfg);
    return {
      ok: res.ok,
      reason: res.reason as FleetLeaderActionResult['reason'],
      pilot: res.pilot,
      admiralId: res.admiralId ?? null,
    };
  }

  const maxSeats = rank === 'vice' ? viceSeats : officerSeats;
  if (!Number.isFinite(safeSeat) || safeSeat < 0 || safeSeat >= maxSeats) {
    return { ok: false, reason: 'invalid_seat', pilot };
  }

  const admState = ensurePilotAdmirals(pilot);
  if (admiralId !== null) {
    const resolved = resolveAdmiralById({ admirals: admState }, admiralId, admCfg);
    if (!resolved) return { ok: false, reason: 'not_found', pilot };
    if (resolved.faction !== faction) {
      return { ok: false, reason: 'wrong_faction', pilot };
    }
    if (rank === 'officer' && resolved.tier === 'legendary') {
      return { ok: false, reason: 'recruit_only', pilot };
    }
  }

  // Ensure target fleet has command arrays sized to current seat counts
  const ensureCommand = (f: Fleet): FleetCommandState => {
    const prev = f.command;
    const vices: (string | null)[] = Array.from(
      { length: viceSeats },
      (_, i) => prev?.vices?.[i] ?? null
    );
    const officers: (string | null)[] = Array.from(
      { length: officerSeats },
      (_, i) => prev?.officers?.[i] ?? null
    );
    const reserve = Array.isArray(prev?.reserve) ? [...prev.reserve] : [];
    return {
      vices,
      officers,
      reserve,
      ...(prev?.transit && prev.transit.length > 0
        ? { transit: prev.transit.map((t) => ({ ...t })) }
        : {}),
    };
  };

  const targetCmdBefore = ensureCommand(targetFleet);
  const prevOccupant =
    rank === 'vice'
      ? targetCmdBefore.vices[safeSeat] ?? null
      : targetCmdBefore.officers[safeSeat] ?? null;

  const updateList = (list: Fleet[]): Fleet[] =>
    list.map((f) => {
      let cur = admiralId !== null ? stripAdmiralFromFleet(f, admiralId) : f;
      if (cur.id !== fleetId) return cur;
      const cmd = ensureCommand(cur);
      if (rank === 'vice') {
        cmd.vices[safeSeat] = admiralId;
      } else {
        cmd.officers[safeSeat] = admiralId;
      }
      if (prevOccupant && prevOccupant !== admiralId && cmd.transit) {
        const nextTransit = cmd.transit.filter((t) => t.admiralId !== prevOccupant);
        if (nextTransit.length > 0) {
          cmd.transit = nextTransit;
        } else {
          delete cmd.transit;
        }
      }
      return { ...cur, command: cmd };
    });

  const nextAlly = updateList(pilot.fleets.ally);
  const nextEnemy = updateList(pilot.fleets.enemy);

  if (prevOccupant && prevOccupant !== admiralId) {
    setAdmiralFleetBinding(admState, prevOccupant, null);
  }
  if (admiralId !== null) {
    setAdmiralFleetBinding(admState, admiralId, fleetId);
  }

  return {
    ok: true,
    admiralId,
    pilot: pruneOrphanSecretaries({
      ...pilot,
      fleets: {
        ...pilot.fleets,
        ally: nextAlly,
        enemy: nextEnemy,
      },
      admirals: admState,
    }),
  };
}

export function unassignAdmiral(
  pilot: PilotAccount,
  fleetId: string
): AdmiralActionResult {
  if (!pilot.fleets) return { ok: false, reason: 'not_found', pilot };
  const allyFleet = pilot.fleets.ally.find((f) => f.id === fleetId);
  const enemyFleet = pilot.fleets.enemy.find((f) => f.id === fleetId);
  const target = allyFleet ?? enemyFleet;
  if (!target) return { ok: false, reason: 'not_found', pilot };
  const faction: FleetFaction = allyFleet ? 'ally' : 'enemy';
  const prevAdmId = target.admiralId;
  if (!prevAdmId) return { ok: true, pilot };

  const admState = ensurePilotAdmirals(pilot);
  if (admState.legendary[prevAdmId]) {
    admState.legendary[prevAdmId] = { fleetId: null };
  } else {
    const rec = admState.recruits.find((r) => r.id === prevAdmId);
    if (rec) rec.fleetId = null;
  }

  const nextList = pilot.fleets[faction].map((f) =>
    f.id === fleetId ? { ...f, admiralId: null } : f
  );

  return {
    ok: true,
    admiralId: prevAdmId,
    pilot: pruneOrphanSecretaries({
      ...pilot,
      fleets: {
        ...pilot.fleets,
        [faction]: nextList,
      },
      admirals: admState,
    }),
  };
}

function pickRandomRecruitName(
  faction: FleetFaction,
  usedNames: ReadonlySet<string>,
  rng: () => number
): string {
  const pool =
    faction === 'ally'
      ? ADMIRALS_DATA.recruitNamePools.ally
      : ADMIRALS_DATA.recruitNamePools.enemy;
  const unused = pool.filter((n) => !usedNames.has(n.toLowerCase()));
  if (unused.length > 0) {
    const idx = Math.floor(rng() * unused.length) % unused.length;
    return unused[idx];
  }
  const base = pool[Math.floor(rng() * pool.length) % pool.length] ?? 'Vance';
  let suffix = 2;
  while (usedNames.has(`${base} ${suffix}`.toLowerCase())) {
    suffix += 1;
  }
  return `${base} ${suffix}`;
}

export function recruitAdmiral(
  pilot: PilotAccount,
  classId: string,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: {
    faction?: FleetFaction;
    free?: boolean;
    rng?: () => number;
    name?: string;
  }
): AdmiralActionResult {
  const cfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  if (!cfg.switchOn) return { ok: false, reason: 'disabled', pilot };
  const classDef = CLASS_BY_ID.get(classId);
  if (!classDef) return { ok: false, reason: 'invalid_class', pilot };

  const faction: FleetFaction = opts?.faction ?? 'ally';
  const isFree = opts?.free ?? faction === 'enemy';
  const rng = opts?.rng ?? Math.random;

  let costPaid = 0;
  let nextNationFund = pilot.nationFund ?? 0;
  if (!isFree) {
    costPaid = getEffectiveAdmiralRecruitCost(pilot, adminConfig);
    if (nextNationFund < costPaid) {
      return { ok: false, reason: 'insufficient_fund', pilot };
    }
    nextNationFund -= costPaid;
  }

  const admState = ensurePilotAdmirals(pilot);
  const usedNames = new Set<string>([
    ...LEGENDARY_ADMIRALS.map((l) => l.name.toLowerCase()),
    ...admState.recruits.map((r) => r.name.toLowerCase()),
  ]);
  const chosenName =
    opts?.name && opts.name.trim().length > 0
      ? opts.name.trim()
      : pickRandomRecruitName(faction, usedNames, rng);

  let seq = admState.recruits.length + 1;
  let newId = `adm_rec_${faction}_${classId}_${seq}`;
  while (admState.recruits.some((r) => r.id === newId)) {
    seq += 1;
    newId = `adm_rec_${faction}_${classId}_${seq}`;
  }

  const newRecruit: PilotRecruitAdmiral = {
    id: newId,
    name: chosenName,
    classId,
    faction,
    fleetId: null,
  };
  admState.recruits.push(newRecruit);

  const resolved: ResolvedAdmiral = {
    id: newId,
    name: chosenName,
    classId,
    classDef,
    tier: 'recruit',
    faction,
    fleetId: null,
    scale: cfg.recruitBuffPct / 100,
  };

  return {
    ok: true,
    admiralId: newId,
    costPaid,
    displayName: formatAdmiralDisplayName(resolved, 'vi'),
    pilot: {
      ...pilot,
      ...(isFree ? {} : { nationFund: nextNationFund }),
      admirals: admState,
    },
  };
}

/**
 * BR-20 ITEM 3: Auto-assigns an admiral when a fleet is created:
 * - Ally: free legendary admiral first, else recruits a paid recruit admiral from `nationFund`.
 * - Enemy: recruits a free random-class recruit admiral from enemy name pool.
 */
export function autoAssignAdmiralForFleet(
  pilot: PilotAccount,
  fleetId: string,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { rng?: () => number; allowPaidRecruit?: boolean }
): AdmiralActionResult {
  const cfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  if (!cfg.switchOn || !pilot.fleets) {
    return { ok: false, reason: 'disabled', pilot };
  }
  const allyFleet = pilot.fleets.ally.find((f) => f.id === fleetId);
  const enemyFleet = pilot.fleets.enemy.find((f) => f.id === fleetId);
  const fleet = allyFleet ?? enemyFleet;
  if (!fleet) return { ok: false, reason: 'not_found', pilot };
  const faction: FleetFaction = allyFleet ? 'ally' : 'enemy';
  const rng = opts?.rng ?? Math.random;
  const admState = ensurePilotAdmirals(pilot);

  if (faction === 'ally') {
    const freeLegendary = LEGENDARY_ADMIRALS.filter(
      (leg) => !admState.legendary[leg.id]?.fleetId
    );
    if (freeLegendary.length > 0) {
      const pick =
        freeLegendary[Math.floor(rng() * freeLegendary.length) % freeLegendary.length];
      return assignAdmiral(
        { ...pilot, admirals: admState },
        fleetId,
        pick.id,
        cfg
      );
    }
    if (opts?.allowPaidRecruit === false) {
      return { ok: false, reason: 'not_found', pilot };
    }
    const randomClass =
      ADMIRAL_CLASSES[
        Math.floor(rng() * ADMIRAL_CLASSES.length) % ADMIRAL_CLASSES.length
      ];
    const recRes = recruitAdmiral(
      { ...pilot, admirals: admState },
      randomClass.classId,
      adminConfig,
      { faction: 'ally', free: false, rng }
    );
    if (!recRes.ok || !recRes.admiralId) return recRes;
    return assignAdmiral(recRes.pilot, fleetId, recRes.admiralId, cfg);
  }

  // Enemy: free recruit admiral of a random class
  const randomClass =
    ADMIRAL_CLASSES[
      Math.floor(rng() * ADMIRAL_CLASSES.length) % ADMIRAL_CLASSES.length
    ];
  const recRes = recruitAdmiral(
    { ...pilot, admirals: admState },
    randomClass.classId,
    adminConfig,
    { faction: 'enemy', free: true, rng }
  );
  if (!recRes.ok || !recRes.admiralId) return recRes;
  return assignAdmiral(recRes.pilot, fleetId, recRes.admiralId, cfg);
}

/**
 * Ensures starting fleets have admirals assigned:
 * - Ally fleets without an admiral receive free random legendary admirals (5 starting VSS fleets -> 5 random legendary).
 * - Enemy fleets without an admiral receive free random-class recruit admirals from the enemy name pool.
 */
export function ensureStartingFleetAdmirals(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): PilotAccount {
  const cfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  if (!cfg.switchOn || !pilot.fleets) return pilot;

  let curPilot: PilotAccount = pilot.admirals
    ? pilot
    : { ...pilot, admirals: createInitialPilotAdmiralsState() };

  // CMDR-1a: In a NEW world, reserve legendary A05 Kai Arden for the first commander fleet
  const firstCmdrFleet = curPilot.fleets!.ally.find(
    (f) => f.faction === 'ally' && f.kind === 'commander' && !f.admiralId
  );
  const anyAllyAssigned = curPilot.fleets!.ally.some((f) => Boolean(f.admiralId));
  const kaiSlot = curPilot.admirals?.legendary?.A05;
  if (
    firstCmdrFleet &&
    (!pilot.admirals || !anyAllyAssigned) &&
    (!kaiSlot || !kaiSlot.fleetId)
  ) {
    const kaiRes = assignAdmiral(curPilot, firstCmdrFleet.id, 'A05', cfg);
    if (kaiRes.ok) curPilot = kaiRes.pilot;
  }

  for (const fleet of curPilot.fleets!.ally) {
    if (fleet.admiralId) continue;
    const res = autoAssignAdmiralForFleet(curPilot, fleet.id, adminConfig, {
      rng,
      allowPaidRecruit: false,
    });
    if (res.ok) curPilot = res.pilot;
  }

  for (const fleet of curPilot.fleets!.enemy) {
    if (fleet.admiralId) continue;
    const res = autoAssignAdmiralForFleet(curPilot, fleet.id, adminConfig, {
      rng,
    });
    if (res.ok) curPilot = res.pilot;
  }

  return curPilot;
}

// ---------------------------------------------------------------------------
// ITEM 3: Personality Scoring for BR-18b Auto Fleet Command
// ---------------------------------------------------------------------------

/**
 * Returns a preference score for assigning `fleet` to `role` at `targetSectorId` in BR-18b auto command.
 * Higher score = stronger personality preference.
 */
export function getAdmiralPersonalityOrderScore(
  pilot: Pick<PilotAccount, 'fleets' | 'admirals'>,
  fleet: Fleet,
  role: FleetRole,
  targetSectorId: string,
  capitalId: string | null,
  rawCfg?: Partial<AdmiralsConfig> | null
): number {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn) return 0;
  const adm = resolveFleetAdmiral(pilot, fleet, cfg);
  if (!adm) return 0;
  const p = adm.classDef.personality;
  let score = 0;

  if (p.prefer.includes(role)) {
    // Primary preferred role gets +10, secondary preferred role gets +6
    score += p.prefer[0] === role ? 10 : 6;
  }
  if (p.stayCapital && capitalId) {
    score += targetSectorId === capitalId ? 12 : -8;
  }
  if (p.joinOtherFleets) {
    const otherOwnAtTarget = (pilot.fleets?.[fleet.faction] ?? []).some(
      (f) =>
        f.id !== fleet.id &&
        ((f.status !== 'moving' && f.locationId === targetSectorId) ||
          (f.status === 'moving' && f.targetId === targetSectorId))
    );
    if (otherOwnAtTarget) score += 8;
  }
  return score;
}

export function isCanVeCommanderFollower(
  pilot: Pick<PilotAccount, 'admirals'>,
  fleet: Pick<Fleet, 'admiralId'>,
  rawCfg?: Partial<AdmiralsConfig> | null
): boolean {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn) return false;
  const adm = resolveFleetAdmiral(pilot, fleet, cfg);
  return Boolean(adm?.classDef.personality.followCommander);
}

// ---------------------------------------------------------------------------
// ITEM 4: Huấn luyện (A15 Lily Hart) Monthly Level Growth
// ---------------------------------------------------------------------------

/**
 * Computes new GEAR join level for a Huấn luyện fleet:
 * fleet average level + 3 (recruit +1.5 -> +2), never above fleet's highest GEAR level.
 */
export function computeTrainingNewGearLevel(
  pilot: Pick<PilotAccount, 'admirals'>,
  fleet: Pick<Fleet, 'admiralId'>,
  fleetAvgLevel: number,
  fleetHighestLevel: number,
  rawCfg?: Partial<AdmiralsConfig> | null
): number {
  const cfg = sanitizeAdmiralsConfig(rawCfg);
  if (!cfg.switchOn) return Math.max(1, Math.floor(fleetAvgLevel));
  const adm = resolveFleetAdmiral(pilot, fleet, cfg);
  if (!adm) return Math.max(1, Math.floor(fleetAvgLevel));
  const eff = adm.classDef.effects.find((e) => e.key === 'newGearAvgLevelPlus');
  if (!eff) return Math.max(1, Math.floor(fleetAvgLevel));
  const bonus = Math.round(getScaledEffectValue(eff, adm));
  return Math.max(
    1,
    Math.min(
      Math.max(1, Math.floor(fleetHighestLevel)),
      Math.floor(fleetAvgLevel) + bonus
    )
  );
}

/**
 * BR-20 ITEM 4: Every 3 world months each GEAR in a legendary Huấn luyện (Lily Hart) fleet
 * gains +1 level (recruit version: every 6 world months), capped so fleet level never exceeds
 * the chỉ huy's max level setting (`maxLevelCap`).
 */
export function tickAdmiralTrainingForMonth(
  pilot: PilotAccount,
  currentMonth: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const cfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
  if (!cfg.switchOn || !pilot.fleets) return pilot;
  const safeMonth = Math.max(0, Math.floor(currentMonth));
  if (safeMonth <= 0) return pilot;

  const maxLevelCap = Math.max(
    1,
    Math.floor(
      adminConfig?.maxLevel ??
        adminConfig?.skillMaxLevel ??
        999_999_999
    )
  );
  const gearList = pilot.gears ? Object.values(pilot.gears) : [];
  const pilotHighestGear = gearList.reduce(
    (m, g) => Math.max(m, Math.floor(g?.level ?? 1)),
    1
  );
  const baseFleetLevel = Math.min(maxLevelCap, pilotHighestGear);

  const admState = ensurePilotAdmirals(pilot);
  const lastByFleet: Record<string, number> = {
    ...(admState.lastTrainingMonthByFleet ?? {}),
  };
  let changed = false;

  const processList = (list: Fleet[]): Fleet[] =>
    list.map((fleet) => {
      const adm = resolveFleetAdmiral(pilot, fleet, cfg);
      if (!adm || adm.classId !== 'huan_luyen') return fleet;
      const interval =
        adm.tier === 'legendary'
          ? cfg.trainingMonthsLegendary
          : cfg.trainingMonthsRecruit;
      const last = lastByFleet[fleet.id] ?? 0;
      const elapsed = safeMonth - last;
      if (elapsed < interval) return fleet;

      const gains = Math.floor(elapsed / interval);
      const curBonus = Math.max(0, Math.floor(fleet.gearLevelBonus ?? 0));
      const room = Math.max(0, maxLevelCap - (baseFleetLevel + curBonus));
      const nextBonus = curBonus + Math.min(gains, room);
      lastByFleet[fleet.id] = last + gains * interval;
      changed = true;
      return {
        ...fleet,
        gearLevelBonus: nextBonus,
      };
    });

  const nextAlly = processList(pilot.fleets.ally);
  const nextEnemy = processList(pilot.fleets.enemy);
  if (!changed) return pilot;

  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
      enemy: nextEnemy,
    },
    admirals: {
      ...admState,
      lastTrainingMonthByFleet: lastByFleet,
    },
  };
}
