import { getCachedConfig, setCachedConfig } from './configCache';
import { BALANCE_CONFIG } from '../data/balance';
import { getMapNodeById, getMapNodes, getSectorById } from '../data/maps';
import type {
  AdminConfig,
  AutoMissionCommittedGroup,
  AutoMissionFleetGroup,
  AutoMissionKind,
  AutoMissionRun,
  AutoMissionsConfig,
  AutoOrderKind,
  AutoOrderSetBy,
  AutoRunViewItem,
  BaseAutoOrderEntry,
  BaseAutoOrdersState,
  BaseAutoRunHistoryEntry,
  BaseFaction,
  BaseLifeConfig,
  BaseLifeGarrisonState,
  BaseLifeState,
  BaseMission,
  BaseMissionKind,
  BaseRuntimeState,
  FleetBattleType,
  FleetLogEntry,
  ForceCommitColumnId,
  ForceCommitGroupId,
  PilotAccount,
  WorldNewsEntry,
} from '../types/game';
import {
  addBaseBuffEvent,
  getTangVienStacks,
  rollTangVienExtraGear,
} from './baseBuffs';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { getBaseModifiers } from './baseModifiers';
import { getBaseSiege } from './baseSiege';
import { applyBattleFund } from './battleFund';
import { getEffectiveBattleCeiling, rollBattleSize } from './battleSize';
import { calculateSingleEnemyReward } from './combatRewards';
import {
  clampEnemyLevel,
  rollEnemyLevelOffset,
  sanitizeEnemyLevelConfig,
} from './enemyLevel';
import {
  getEffectiveForceCommitFillOrder,
  getEffectiveForceCommitFillPct,
  getEffectiveForceCommitManagerAuto,
  getEffectiveForceCommitPct,
  releaseBaseGear,
  reserveBaseGear,
  sanitizeForceCommitConfig,
} from './forceCommit';
import {
  appendFleetLog,
  findFleetById,
  getFleetSectorDisplayName,
  isCommanderFleet,
  resolveFleetTaskForceMeta,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
  sanitizeFleetSupportConfig,
  splitCommanderRewardsByWeight,
} from './fleets';
import { runCommanderSelfFightForDay } from './fleetSelfFight';
import {
  applyAutoMissionFleetLosses,
  applyCommanderWalletRewardShare,
  checkCommanderHelpRequestsForDay,
  computeAutoBattleBaseRewards,
  getCommanderPickOptions,
  getTotalAvailableHelperGear,
  lendFleetsForAutoMission,
  pruneCompletedCommanderLoans,
  reserveCommanderPickForAutoMission,
  reserveSingleCommanderFleetForAutoMission,
  returnAutoMissionFleetGear,
  splitAutoMissionLossesBySize,
} from './fleetSupport';
import { getSectorFaction } from './frontline';
import {
  allocateSparesAcrossGroups,
  computeEffectiveGearRepairDays,
  recordDestroyedInPool,
  recordDestroyedSpares,
  sanitizeGearRecoveryConfig,
} from './gearRecovery';
import {
  applyReductionFloor,
  getNationBuffsRepairTimePct,
} from './nationBuffs';
import { sanitizeNationConfig } from './nationConfig';
import { applyEnemyCountBonus } from './threat';

export const AUTO_MISSIONS_MAX = 999_999_999;
export const WORLD_MONTH_DAYS_FOR_AUTO_ORDER = 30;

export const DEFAULT_AUTO_MISSIONS_CONFIG: AutoMissionsConfig = {
  switchOn: true,
  autoPatrolEveryDays: 7,
  rounds: 5,
  hoursPerRound: 2,
  lossPctLoser: 50,
  lossPctWinner: 20,
  defaultAutoPatrolOn: true,
  baseLeadGear: 1,
};

const AUTO_GROUPS: readonly ForceCommitGroupId[] = [
  'local',
  'garrison',
  'orbital',
  'patrol',
];

let autoRunSeq = 1;

function clampInt(
  raw: unknown,
  fallback: number,
  min = 0,
  max = AUTO_MISSIONS_MAX
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function cloneAutoMissionsConfig(
  cfg: AutoMissionsConfig = DEFAULT_AUTO_MISSIONS_CONFIG
): AutoMissionsConfig {
  return {
    switchOn: Boolean(cfg.switchOn),
    autoPatrolEveryDays: cfg.autoPatrolEveryDays,
    rounds: cfg.rounds,
    hoursPerRound: cfg.hoursPerRound,
    lossPctLoser: cfg.lossPctLoser,
    lossPctWinner: cfg.lossPctWinner,
    defaultAutoPatrolOn: Boolean(cfg.defaultAutoPatrolOn),
    baseLeadGear: cfg.baseLeadGear ?? DEFAULT_AUTO_MISSIONS_CONFIG.baseLeadGear ?? 1,
  };
}

const autoMissionsConfigCache = new WeakMap<object, AutoMissionsConfig>();

export function sanitizeAutoMissionsConfig(
  raw?: Partial<AutoMissionsConfig> | null
): AutoMissionsConfig {
  const def = DEFAULT_AUTO_MISSIONS_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneAutoMissionsConfig(def);
  }
  const cached = getCachedConfig(autoMissionsConfigCache, raw);
  if (cached) return cached;
  return setCachedConfig(autoMissionsConfigCache, raw, {
    switchOn: typeof raw.switchOn === 'boolean' ? raw.switchOn : def.switchOn,
    autoPatrolEveryDays: clampInt(
      raw.autoPatrolEveryDays,
      def.autoPatrolEveryDays,
      0,
      AUTO_MISSIONS_MAX
    ),
    rounds: clampInt(raw.rounds, def.rounds, 0, AUTO_MISSIONS_MAX),
    hoursPerRound: clampInt(
      raw.hoursPerRound,
      def.hoursPerRound,
      0,
      AUTO_MISSIONS_MAX
    ),
    lossPctLoser: clampInt(raw.lossPctLoser, def.lossPctLoser, 0, 100),
    lossPctWinner: clampInt(raw.lossPctWinner, def.lossPctWinner, 0, 100),
    defaultAutoPatrolOn:
      typeof raw.defaultAutoPatrolOn === 'boolean'
        ? raw.defaultAutoPatrolOn
        : def.defaultAutoPatrolOn,
    baseLeadGear: clampInt(
      raw.baseLeadGear,
      def.baseLeadGear ?? 1,
      0,
      AUTO_MISSIONS_MAX
    ),
  });
}

function sanitizeAutoOrderSetBy(raw: unknown): AutoOrderSetBy {
  if (raw === 'commander' || raw === 'manager' || raw === 'default') {
    return raw;
  }
  return 'default';
}

function sanitizeAutoOrderEntry(
  raw: unknown,
  defaultOn: boolean
): BaseAutoOrderEntry {
  if (!raw || typeof raw !== 'object') {
    return { on: defaultOn, untilDay: null, setBy: 'default' };
  }
  const obj = raw as Partial<BaseAutoOrderEntry>;
  const on = typeof obj.on === 'boolean' ? obj.on : defaultOn;
  const untilDay =
    typeof obj.untilDay === 'number' &&
    Number.isFinite(obj.untilDay) &&
    obj.untilDay >= 0
      ? Math.floor(obj.untilDay)
      : null;
  const setBy = sanitizeAutoOrderSetBy(obj.setBy);
  return { on, untilDay, setBy };
}

export function createDefaultBaseAutoOrders(
  cfg?: Partial<AutoMissionsConfig> | null
): BaseAutoOrdersState {
  const safeCfg = sanitizeAutoMissionsConfig(cfg);
  return {
    patrol: {
      on: safeCfg.defaultAutoPatrolOn,
      untilDay: null,
      setBy: 'default',
    },
    pirate: {
      on: true,
      untilDay: null,
      setBy: 'default',
    },
  };
}

export function sanitizeBaseAutoOrders(
  raw: unknown,
  cfg?: Partial<AutoMissionsConfig> | null
): BaseAutoOrdersState {
  const safeCfg = sanitizeAutoMissionsConfig(cfg);
  if (!raw || typeof raw !== 'object') {
    return createDefaultBaseAutoOrders(safeCfg);
  }
  const obj = raw as Partial<BaseAutoOrdersState>;
  const lastAutoPatrolDay =
    typeof obj.lastAutoPatrolDay === 'number' &&
    Number.isFinite(obj.lastAutoPatrolDay) &&
    obj.lastAutoPatrolDay >= 0
      ? Math.floor(obj.lastAutoPatrolDay)
      : undefined;
  return {
    patrol: sanitizeAutoOrderEntry(obj.patrol, safeCfg.defaultAutoPatrolOn),
    pirate: sanitizeAutoOrderEntry(obj.pirate, true),
    ...(lastAutoPatrolDay !== undefined ? { lastAutoPatrolDay } : {}),
  };
}

function isValidGroupId(raw: unknown): raw is ForceCommitGroupId {
  return (
    raw === 'local' ||
    raw === 'garrison' ||
    raw === 'orbital' ||
    raw === 'patrol'
  );
}

export function sanitizeAutoRuns(raw: unknown): AutoMissionRun[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: AutoMissionRun[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<AutoMissionRun>;
    if (typeof obj.id !== 'string' || !obj.id.trim()) continue;
    if (typeof obj.sectorId !== 'string' || !obj.sectorId.trim()) continue;
    if (obj.faction !== 'allied' && obj.faction !== 'hostile') continue;
    if (
      obj.kind !== 'patrol' &&
      obj.kind !== 'pirate' &&
      obj.kind !== 'mission'
    ) {
      continue;
    }
    if (typeof obj.forceRef !== 'string' || !obj.forceRef.trim()) continue;
    const committedGroups: AutoMissionCommittedGroup[] = Array.isArray(
      obj.committedGroups
    )
      ? obj.committedGroups
          .filter((g) => g && typeof g === 'object' && isValidGroupId(g.group))
          .map((g) => {
            const regularCount = Math.max(0, Math.floor(Number(g.regularCount) || 0));
            const spareCount = Math.max(0, Math.floor(Number(g.spareCount) || 0));
            return {
              group: g.group,
              regularCount,
              spareCount,
              total: regularCount + spareCount,
            };
          })
          .filter((g) => g.total > 0)
      : [];
    const ourStart = Math.max(1, Math.floor(Number(obj.ourStart) || 1));
    const enemyStart = Math.max(1, Math.floor(Number(obj.enemyStart) || 1));
    const rounds = Math.max(1, Math.floor(Number(obj.rounds) || 5));
    const round = Math.max(0, Math.min(rounds, Math.floor(Number(obj.round) || 0)));
    const hoursPerRound = Math.max(
      1,
      Math.floor(Number(obj.hoursPerRound) || 2)
    );
    const startedAtWorldDay =
      typeof obj.startedAtWorldDay === 'number' &&
      Number.isFinite(obj.startedAtWorldDay)
        ? Math.max(0, obj.startedAtWorldDay)
        : 0;
    const nextRoundWorldDay =
      typeof obj.nextRoundWorldDay === 'number' &&
      Number.isFinite(obj.nextRoundWorldDay)
        ? Math.max(startedAtWorldDay, obj.nextRoundWorldDay)
        : startedAtWorldDay + hoursPerRound / 24;
    const ourTotalLosses = Math.max(
      0,
      Math.min(ourStart, Math.floor(Number(obj.ourTotalLosses) || 0))
    );
    const enemyTotalLosses = Math.max(
      0,
      Math.min(enemyStart, Math.floor(Number(obj.enemyTotalLosses) || 0))
    );
    const ourLeft = Math.max(
      0,
      Math.min(ourStart, Math.floor(Number(obj.ourLeft) ?? ourStart))
    );
    const enemyLeft = Math.max(
      0,
      Math.min(enemyStart, Math.floor(Number(obj.enemyLeft) ?? enemyStart))
    );
    const missionKind: BaseMissionKind | undefined =
      obj.missionKind === 'tuan_tra' ||
      obj.missionKind === 'ho_tong' ||
      obj.missionKind === 'truy_quet' ||
      obj.missionKind === 'trinh_sat'
        ? obj.missionKind
        : undefined;

    const fleetGroups: AutoMissionFleetGroup[] = Array.isArray(obj.fleetGroups)
      ? obj.fleetGroups
          .filter(
            (fg): fg is AutoMissionFleetGroup =>
              Boolean(fg) &&
              typeof fg === 'object' &&
              typeof fg.fleetId === 'string' &&
              fg.fleetId.trim().length > 0
          )
          .map((fg) => {
            const count = Math.max(0, Math.floor(Number(fg.count) || 0));
            const kind: 'national' | 'commander' | undefined =
              fg.kind === 'national' || fg.kind === 'commander'
                ? fg.kind
                : undefined;
            return {
              fleetId: fg.fleetId.trim(),
              count,
              ...(kind ? { kind } : {}),
            };
          })
          .filter((fg) => fg.count > 0)
      : [];
    const cmdrGearSent =
      typeof obj.cmdrGearSent === 'number' &&
      Number.isFinite(obj.cmdrGearSent) &&
      obj.cmdrGearSent > 0
        ? Math.floor(obj.cmdrGearSent)
        : undefined;
    const totalGearSent =
      typeof obj.totalGearSent === 'number' &&
      Number.isFinite(obj.totalGearSent) &&
      obj.totalGearSent > 0
        ? Math.floor(obj.totalGearSent)
        : undefined;
    const cmdrKills =
      typeof obj.cmdrKills === 'number' &&
      Number.isFinite(obj.cmdrKills) &&
      obj.cmdrKills >= 0
        ? Math.floor(obj.cmdrKills)
        : undefined;
    const paidCr =
      typeof obj.paidCr === 'number' &&
      Number.isFinite(obj.paidCr) &&
      obj.paidCr >= 0
        ? Math.round(obj.paidCr)
        : undefined;
    const paidWp =
      typeof obj.paidWp === 'number' &&
      Number.isFinite(obj.paidWp) &&
      obj.paidWp >= 0
        ? Math.round(obj.paidWp)
        : undefined;
    const paidExp =
      typeof obj.paidExp === 'number' &&
      Number.isFinite(obj.paidExp) &&
      obj.paidExp >= 0
        ? Math.round(obj.paidExp)
        : undefined;
    const selfFleetId =
      typeof obj.selfFleetId === 'string' && obj.selfFleetId.trim().length > 0
        ? obj.selfFleetId.trim()
        : undefined;

    out.push({
      id: obj.id,
      sectorId: obj.sectorId,
      faction: obj.faction,
      kind: obj.kind,
      sourceId: typeof obj.sourceId === 'string' ? obj.sourceId : null,
      ...(missionKind ? { missionKind } : {}),
      forceRef: obj.forceRef,
      committedGroups,
      ...(fleetGroups.length > 0 ? { fleetGroups } : {}),
      ...(cmdrGearSent !== undefined ? { cmdrGearSent } : {}),
      ...(totalGearSent !== undefined ? { totalGearSent } : {}),
      ...(cmdrKills !== undefined ? { cmdrKills } : {}),
      ...(paidCr !== undefined ? { paidCr } : {}),
      ...(paidWp !== undefined ? { paidWp } : {}),
      ...(paidExp !== undefined ? { paidExp } : {}),
      ...(selfFleetId !== undefined ? { selfFleetId } : {}),
      ourStart,
      enemyStart,
      enemyLevel: Math.max(1, Math.round(Number(obj.enemyLevel) || 1)),
      rewardMult:
        typeof obj.rewardMult === 'number' &&
        Number.isFinite(obj.rewardMult) &&
        obj.rewardMult > 0
          ? obj.rewardMult
          : BALANCE_CONFIG.rewardMultDefault,
      won: Boolean(obj.won),
      ourTotalLosses,
      enemyTotalLosses,
      round,
      rounds,
      hoursPerRound,
      startedAtWorldDay,
      nextRoundWorldDay,
      ourLeft,
      enemyLeft,
      startedDay: Math.max(0, Math.floor(Number(obj.startedDay) || 0)),
    });
  }
  return out.length > 0 ? out : undefined;
}

// ---------------------------------------------------------------------------
// Pool helpers
// ---------------------------------------------------------------------------

function getGroupPool(
  life: BaseLifeState,
  group: ForceCommitGroupId
): BaseLifeGarrisonState {
  switch (group) {
    case 'local':
      return life.localSquad ?? { ready: 0, damagedUntil: [], restUntil: [] };
    case 'garrison':
      return life.garrison;
    case 'orbital':
      return life.support;
    case 'patrol':
      return life.patrolSquad ?? { ready: 0, damagedUntil: [], restUntil: [] };
  }
}

function setGroupPool(
  life: BaseLifeState,
  group: ForceCommitGroupId,
  pool: BaseLifeGarrisonState
): BaseLifeState {
  switch (group) {
    case 'local':
      return { ...life, localSquad: pool };
    case 'garrison':
      return { ...life, garrison: pool };
    case 'orbital':
      return { ...life, support: pool };
    case 'patrol':
      return { ...life, patrolSquad: pool };
  }
}

function toCompletedBuildingInputs(
  buildings: BaseLifeState['buildings']
): Array<{ id: string; level: number; prebuilt?: boolean }> {
  return buildings
    .filter((b) => b.level > 0)
    .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));
}

// ---------------------------------------------------------------------------
// ITEM 1 & ITEM 4 — Per-base auto orders & manager besiege pause
// ---------------------------------------------------------------------------

export function setBaseAutoOrder(
  pilot: PilotAccount,
  sectorId: string,
  kind: AutoOrderKind,
  on: boolean,
  months: number | null,
  cfg?: Partial<AutoMissionsConfig> | null
): PilotAccount {
  const bs = pilot.baseStates?.[sectorId];
  if (!bs) return pilot;
  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const untilDay =
    months !== null &&
    typeof months === 'number' &&
    Number.isFinite(months) &&
    months > 0
      ? currentDay + Math.round(months) * WORLD_MONTH_DAYS_FOR_AUTO_ORDER
      : null;

  const prevOrders = sanitizeBaseAutoOrders(bs.autoOrders, cfg);
  const nextOrders: BaseAutoOrdersState = {
    ...prevOrders,
    [kind]: {
      on: Boolean(on),
      untilDay,
      setBy: 'commander',
    },
  };

  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...bs,
        autoOrders: nextOrders,
      },
    },
  };
}

/**
 * Expires timed auto orders whose `untilDay <= day` back to defaults, AND
 * enforces BR-12 manager rule: when besieged (BR-10 managerAuto condition),
 * manager turns Tự tuần tra OFF until siege is over (`setBy: 'manager'`),
 * NEVER overriding a commander choice (`setBy: 'commander'`).
 */
export function tickAutoOrdersForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  const safeDay = Math.max(0, Math.floor(day));
  const autoCfg = sanitizeAutoMissionsConfig(adminConfig?.autoMissions);
  const fcCfg = sanitizeForceCommitConfig(adminConfig?.forceCommit);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nodes = getMapNodes();

  let changed = false;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...pilot.baseStates,
  };

  for (const node of nodes) {
    const bs = nextBaseStates[node.id];
    if (!bs) continue;
    const faction: BaseFaction = getSectorFaction(pilot, node.id);
    if (faction === 'neutral') continue;

    const prevOrders = sanitizeBaseAutoOrders(bs.autoOrders, autoCfg);
    let patrol = { ...prevOrders.patrol };
    let pirate = { ...prevOrders.pirate };
    let rowChanged = !bs.autoOrders;

    if (patrol.untilDay !== null && safeDay >= patrol.untilDay) {
      patrol = {
        on: autoCfg.defaultAutoPatrolOn,
        untilDay: null,
        setBy: 'default',
      };
      rowChanged = true;
    }
    if (pirate.untilDay !== null && safeDay >= pirate.untilDay) {
      pirate = {
        on: true,
        untilDay: null,
        setBy: 'default',
      };
      rowChanged = true;
    }

    // Manager besiege pause for Tự tuần tra (never overrides commander)
    if (fcCfg.switchOn && bs.life && patrol.setBy !== 'commander') {
      const autoMgr = getEffectiveForceCommitManagerAuto(
        pilot,
        node.id,
        fcCfg
      );
      const siege = getBaseSiege(
        bs,
        node.baseType,
        adminConfig?.baseSiege,
        baseLifeCfg,
        adminConfig?.baseTypes,
        node.baseTypeVariant
      );
      const hpPct = siege.maxHp > 0 ? (siege.hp / siege.maxHp) * 100 : 100;
      const shieldPct =
        siege.maxShield > 0 ? (siege.shield / siege.maxShield) * 100 : 100;
      const avgPct = (hpPct + shieldPct) / 2;
      const isBesieged =
        Boolean(bs.underAttack) || avgPct < autoMgr.besiegedAvgPct;
      const shouldPause = autoMgr.enabled && isBesieged;

      if (shouldPause) {
        if (patrol.on || patrol.setBy !== 'manager') {
          patrol = { on: false, untilDay: null, setBy: 'manager' };
          rowChanged = true;
        }
      } else if (patrol.setBy === 'manager') {
        patrol = {
          on: autoCfg.defaultAutoPatrolOn,
          untilDay: null,
          setBy: 'default',
        };
        rowChanged = true;
      }
    }

    if (rowChanged) {
      nextBaseStates[node.id] = {
        ...bs,
        autoOrders: {
          ...prevOrders,
          patrol,
          pirate,
        },
      };
      changed = true;
    }
  }

  if (!changed) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

// ---------------------------------------------------------------------------
// ITEM 2 — Start Auto Run (BR-10 reserve, BR-2 enemy roll, NPC clash power roll)
// ---------------------------------------------------------------------------

export type AutoMissionRef =
  | {
      kind: 'patrol';
      sectorId: string;
      sourceId?: string | null;
      rewardMult?: number;
    }
  | {
      kind: 'pirate';
      sectorId: string;
      sourceId?: string | null;
      sizeOverride?: number;
      rewardMult?: number;
    }
  | {
      kind: 'mission';
      sectorId: string;
      sourceId: string;
      rewardMult?: number;
    };

export interface StartAutoRunResult {
  ok: boolean;
  reason?:
    | 'switch_off'
    | 'invalid_base'
    | 'no_life'
    | 'no_ready_gear'
    | 'already_running'
    | 'invalid_mission';
  pilot: PilotAccount;
  run?: AutoMissionRun;
}

/**
 * Same power formula as `computeSideAutoPower` in `baseClashes.ts`,
 * evaluated on the committed GEAR count for an auto mission.
 */
export function computeAutoCommittedPower(
  sectorId: string,
  life: BaseLifeState,
  faction: 'allied' | 'hostile',
  committedCount: number,
  baseLifeCfg: BaseLifeConfig,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const node = getMapNodeById(sectorId);
  if (!node) return Math.max(1, round2(committedCount * 10 + 5));
  const mods = getBaseModifiers(
    {
      baseType: node.baseType,
      ...(node.baseTypeVariant ? { baseTypeVariant: node.baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    baseLifeCfg,
    adminConfig?.baseTypes
  );
  const pct = faction === 'allied' ? mods.defPct : mods.enemyShipPct;
  const power = Math.max(0, committedCount) * 10 * (1 + pct / 100) + 5;
  return Math.max(1, round2(power));
}

export function computeAutoEnemyPower(enemyCount: number): number {
  return Math.max(1, round2(Math.max(0, enemyCount) * 10 + 5));
}

function getSecurityBandIndexAndRow(
  score: number,
  cfg: BaseLifeConfig
): { index: number; enemyShipPct: number; isMostDangerous: boolean } {
  const bands = cfg.security.bands;
  if (!Array.isArray(bands) || bands.length === 0) {
    return { index: 0, enemyShipPct: 0, isMostDangerous: false };
  }
  const safe = Math.max(0, Math.min(100, Number.isFinite(score) ? score : 0));
  let idx = 0;
  for (let i = 0; i < bands.length; i++) {
    if (safe >= bands[i].min) idx = i;
    else break;
  }
  return {
    index: idx,
    enemyShipPct: bands[idx]?.enemyShipPct ?? 0,
    isMostDangerous: idx === bands.length - 1,
  };
}

export function computeCommittedGroupsForAuto(
  pilot: PilotAccount,
  sectorId: string,
  column: ForceCommitColumnId,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { keepHomePct?: number }
): AutoMissionCommittedGroup[] {
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  const node = getMapNodeById(sectorId);
  if (!bs || !life || !node) return [];

  const fcCfg = sanitizeForceCommitConfig(adminConfig?.forceCommit);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const fillOrder = getEffectiveForceCommitFillOrder(pilot, sectorId, fcCfg);
  const spareAlloc = allocateSparesAcrossGroups(node, life, day, {
    baseLifeCfg,
    baseTypesCfg: adminConfig?.baseTypes,
    gearRecoveryCfg: adminConfig?.gearRecovery,
    fillOrder,
  });

  const orderedGroups: ForceCommitGroupId[] = [];
  for (const row of fillOrder) {
    if (row !== 'fleet' && !orderedGroups.includes(row)) {
      orderedGroups.push(row);
    }
  }
  for (const g of AUTO_GROUPS) {
    if (!orderedGroups.includes(g)) orderedGroups.push(g);
  }

  const battleCeiling = Math.max(
    0,
    Math.floor(getEffectiveBattleCeiling(adminConfig ?? undefined))
  );
  const keepPct =
    opts?.keepHomePct !== undefined && Number.isFinite(opts.keepHomePct)
      ? Math.max(0, Math.min(100, opts.keepHomePct))
      : 0;
  let remainingCeiling = battleCeiling;

  const committed: AutoMissionCommittedGroup[] = [];
  for (const group of orderedGroups) {
    if (remainingCeiling <= 0) break;
    const pool = getGroupPool(life, group);
    const regularAvail = Math.max(0, Math.floor(pool.ready));
    const regularSendCap =
      keepPct > 0
        ? Math.floor((regularAvail * (100 - keepPct)) / 100)
        : regularAvail;
    const spareAvail = Math.max(0, spareAlloc.spareFlyingByGroup[group] ?? 0);
    const totalAvail = regularAvail + spareAvail;
    if (totalAvail <= 0) continue;
    const sourceFillPct = getEffectiveForceCommitFillPct(pilot, sectorId, group);
    if (sourceFillPct <= 0) continue;
    const sourceCap = Math.floor((totalAvail * sourceFillPct) / 100);
    if (sourceCap <= 0) continue;

    const { pct } = getEffectiveForceCommitPct(
      pilot,
      sectorId,
      group,
      column,
      fcCfg
    );
    if (pct <= 0) continue;

    const maxSendable = regularSendCap + spareAvail;
    const want = Math.min(
      remainingCeiling,
      sourceCap,
      maxSendable,
      Math.ceil((totalAvail * pct) / 100)
    );
    if (want <= 0) continue;
    const regularCount = Math.min(regularSendCap, want);
    const spareCount = Math.min(spareAvail, want - regularCount);
    const total = regularCount + spareCount;
    if (total > 0) {
      committed.push({ group, regularCount, spareCount, total });
      remainingCeiling -= total;
    }
  }

  return committed;
}

function sliceCommittedGroups(
  groups: readonly AutoMissionCommittedGroup[],
  maxCount: number
): AutoMissionCommittedGroup[] {
  let remaining = Math.max(0, Math.floor(maxCount));
  if (remaining <= 0) return [];
  const out: AutoMissionCommittedGroup[] = [];
  for (const g of groups) {
    if (remaining <= 0) break;
    const takeTotal = Math.min(remaining, Math.max(0, Math.floor(g.total)));
    if (takeTotal <= 0) continue;
    const regularCount = Math.min(Math.max(0, Math.floor(g.regularCount)), takeTotal);
    const spareCount = Math.min(
      Math.max(0, Math.floor(g.spareCount)),
      Math.max(0, takeTotal - regularCount)
    );
    const total = regularCount + spareCount;
    if (total > 0) {
      out.push({ group: g.group, regularCount, spareCount, total });
      remaining -= total;
    }
  }
  return out;
}

export function startAutoMissionRun(
  pilot: PilotAccount,
  ref: AutoMissionRef,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  opts?: {
    worldDayFloat?: number;
    markLastAutoPatrol?: boolean;
    cmdrPick?: number;
    /** CMDR-SELF-1: When set, take commander GEAR from THIS fleet only and mark the run with selfFleetId. */
    selfFleetId?: string;
  }
): StartAutoRunResult {
  const autoCfg = sanitizeAutoMissionsConfig(adminConfig?.autoMissions);
  if (!autoCfg.switchOn) {
    return { ok: false, reason: 'switch_off', pilot };
  }

  const sectorId = ref.sectorId;
  const node = getMapNodeById(sectorId);
  const bs = pilot.baseStates?.[sectorId];
  if (!node || !bs) {
    return { ok: false, reason: 'invalid_base', pilot };
  }
  const faction = getSectorFaction(pilot, sectorId);
  if (faction !== 'allied' && faction !== 'hostile') {
    return { ok: false, reason: 'invalid_base', pilot };
  }
  const life = bs.life;
  if (!life) {
    return { ok: false, reason: 'no_life', pilot };
  }

  // Prevent duplicate run for the same sourceId (mission or pirate incident)
  if (
    ref.sourceId &&
    (pilot.autoRuns ?? []).some((r) => r.sourceId === ref.sourceId)
  ) {
    return { ok: false, reason: 'already_running', pilot };
  }

  // Validate mission if kind === 'mission'
  let matchedMission: BaseMission | undefined;
  if (ref.kind === 'mission') {
    matchedMission = life.missions?.find((m) => m.id === ref.sourceId);
    if (!matchedMission || matchedMission.kind === 'trinh_sat') {
      return { ok: false, reason: 'invalid_mission', pilot };
    }
  }

  const worldDayFloat =
    typeof opts?.worldDayFloat === 'number' && Number.isFinite(opts.worldDayFloat)
      ? Math.max(0, opts.worldDayFloat)
      : Math.max(0, pilot.worldClock?.worldDay ?? 0);
  const currentDay = Math.floor(worldDayFloat);

  const column: ForceCommitColumnId =
    ref.kind === 'pirate' ? 'pirate' : 'patrol';
  const baseGroupsFull = computeCommittedGroupsForAuto(
    pilot,
    sectorId,
    column,
    currentDay,
    adminConfig
  );
  const selfFleetId =
    faction === 'allied' &&
    typeof opts?.selfFleetId === 'string' &&
    opts.selfFleetId.trim().length > 0
      ? opts.selfFleetId.trim()
      : undefined;
  const selfFleet = selfFleetId
    ? pilot.fleets?.ally.find(
        (f) => f.id === selfFleetId && isCommanderFleet(f)
      )
    : undefined;
  if (selfFleetId && (!selfFleet || Math.floor(selfFleet.pool.ready) <= 0)) {
    return { ok: false, reason: 'no_ready_gear', pilot };
  }

  const fullBaseCount = baseGroupsFull.reduce((acc, g) => acc + g.total, 0);
  const availCmdrGear = selfFleet
    ? Math.max(0, Math.floor(selfFleet.pool.ready))
    : faction === 'allied'
      ? Math.max(
          0,
          getCommanderPickOptions(pilot, sectorId, adminConfig, {
            includeSelfRuns: false,
          }).max
        )
      : 0;
  const hasExplicitCmdrPick = !selfFleet && opts?.cmdrPick !== undefined;
  const requestedCmdrPick =
    hasExplicitCmdrPick &&
    faction === 'allied' &&
    typeof opts.cmdrPick === 'number' &&
    Number.isFinite(opts.cmdrPick) &&
    opts.cmdrPick > 0
      ? Math.min(Math.floor(opts.cmdrPick), availCmdrGear)
      : 0;
  const totalAvailNationalHelpers = selfFleet
    ? 0
    : getTotalAvailableHelperGear(
        pilot,
        sectorId,
        faction,
        ref.kind,
        adminConfig,
        undefined,
        { sourceId: ref.sourceId ?? undefined, currentDay, skipCommanderLoans: true }
      );
  const effectiveAvailCmdr = hasExplicitCmdrPick
    ? requestedCmdrPick
    : availCmdrGear;
  if (
    fullBaseCount <= 0 &&
    effectiveAvailCmdr <= 0 &&
    totalAvailNationalHelpers <= 0
  ) {
    return { ok: false, reason: 'no_ready_gear', pilot };
  }

  const runId = `auto_${ref.kind}_${sectorId}_${currentDay}_${autoRunSeq++}`;
  const forceRef = `auto:${runId}`;
  let workingPilot = pilot;

  // Roll enemy count & level using BR-2 rules (security band only) — exact RNG order preserved
  const sector = getSectorById(sectorId);
  const battleCeiling = getEffectiveBattleCeiling(adminConfig ?? undefined);
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const enemyLevelCfg = sanitizeEnemyLevelConfig(adminConfig?.enemyLevel);
  const matchedIncident =
    ref.kind === 'pirate' && ref.sourceId
      ? (pilot.pirateIncidents ?? []).find((inc) => inc.id === ref.sourceId)
      : undefined;

  let enemyStart: number;
  if (ref.kind === 'pirate' && ref.sizeOverride && ref.sizeOverride > 0) {
    enemyStart = Math.max(1, Math.min(battleCeiling, Math.floor(ref.sizeOverride)));
  } else if (matchedIncident) {
    enemyStart = Math.max(
      1,
      Math.min(battleCeiling, Math.floor(matchedIncident.size))
    );
  } else {
    enemyStart = rollBattleSize(
      {
        squadSize: sector.squadSize ?? 4,
        sizeRange:
          adminConfig?.sectorSizeRanges?.[sector.id] ?? sector.sizeRange,
      },
      battleCeiling,
      rng
    ).enemies;
  }

  const mods = getBaseModifiers(
    {
      baseType: node.baseType,
      ...(node.baseTypeVariant ? { baseTypeVariant: node.baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    baseLifeCfg,
    adminConfig?.baseTypes
  );

  let bandEnemyGearPlus = 0;
  if (baseLifeCfg.switches.life && baseLifeCfg.switches.security) {
    const band = getSecurityBandIndexAndRow(life.score, baseLifeCfg);
    const bandEnemyShipPct = band.enemyShipPct + mods.enemyShipPct;
    if (bandEnemyShipPct !== 0) {
      enemyStart = applyEnemyCountBonus(
        enemyStart,
        bandEnemyShipPct,
        battleCeiling,
        true
      );
    }
    bandEnemyGearPlus = band.isMostDangerous ? 1 : 0;
  }
  enemyStart = Math.max(1, Math.floor(enemyStart));

  const activeGearLevel =
    workingPilot.gears[workingPilot.activeGearId]?.level ?? 1;
  const anchorLevel = Math.max(1, activeGearLevel - 2 + mods.effectiveTier);
  const levelKind = ref.kind === 'pirate' ? 'pirate' : 'patrol';
  const offset = rollEnemyLevelOffset(levelKind, enemyLevelCfg, rng);
  const enemyLevel = clampEnemyLevel(
    anchorLevel + offset + bandEnemyGearPlus,
    enemyLevelCfg
  );

  // TANGVIEN-1 ITEM 2: Count Tăng viện extra GEAR (trimmed by battleCeiling) into auto mission force & power
  const enemyTvSide =
    ref.kind === 'pirate'
      ? 'pirate'
      : faction === 'allied'
        ? 'hostile'
        : 'allied';
  const enemyTvStacks = getTangVienStacks(
    workingPilot,
    sectorId,
    enemyTvSide,
    adminConfig?.baseBuffs
  );
  if (enemyTvStacks > 0) {
    const enemyTvExtra = rollTangVienExtraGear(
      enemyTvStacks,
      adminConfig?.baseBuffs,
      rng
    );
    if (enemyTvExtra > 0) {
      enemyStart = Math.min(battleCeiling, enemyStart + enemyTvExtra);
    }
  }
  const ownTvSide = faction === 'allied' ? 'allied' : 'hostile';
  const ownTvStacks = getTangVienStacks(
    workingPilot,
    sectorId,
    ownTvSide,
    adminConfig?.baseBuffs
  );
  const ownTvExtra =
    ownTvStacks > 0
      ? rollTangVienExtraGear(ownTvStacks, adminConfig?.baseBuffs, rng)
      : 0;

  // P2-5 ITEM 0: Keep the SAME total mission size as today; fill order:
  // 1) base lead GEAR (min(baseLeadGear, fullBaseCount, targetTotal))
  // 2) VSS Commander GEAR (posted + escort as getCommanderPickOptions; or explicit cmdrPick clamped to avail & total - lead)
  // 3) other fleets (or base first when explicit cmdrPick is given so base fills the rest)
  // 4) base tops up whatever is still missing up to fullBaseCount
  const patrolGearBonus =
    ref.kind === 'patrol'
      ? Math.max(0, Math.round(mods.extra.patrolGearPlus ?? 0))
      : 0;
  const targetTotal = Math.min(
    battleCeiling,
    Math.max(fullBaseCount, enemyStart) + patrolGearBonus
  );
  const baseLeadCfg = Math.max(0, Math.floor(autoCfg.baseLeadGear ?? 1));
  const leadCount = Math.min(baseLeadCfg, fullBaseCount, targetTotal);

  let fleetGroups: AutoMissionFleetGroup[] = [];
  let nationalLent = 0;
  let cmdrLent = 0;
  let baseCount = leadCount;

  const cmdrTarget = hasExplicitCmdrPick
    ? Math.min(
        requestedCmdrPick,
        availCmdrGear,
        Math.max(0, targetTotal - leadCount)
      )
    : Math.min(availCmdrGear, Math.max(0, targetTotal - leadCount));

  if (selfFleet && cmdrTarget <= 0) {
    return { ok: false, reason: 'no_ready_gear', pilot };
  }

  if (cmdrTarget > 0 && faction === 'allied') {
    const pickRes = selfFleet
      ? reserveSingleCommanderFleetForAutoMission(
          workingPilot,
          selfFleet.id,
          sectorId,
          cmdrTarget,
          adminConfig
        )
      : reserveCommanderPickForAutoMission(
          workingPilot,
          sectorId,
          cmdrTarget,
          ref.kind,
          currentDay,
          adminConfig
        );
    workingPilot = pickRes.pilot;
    fleetGroups = [...pickRes.fleetGroups];
    cmdrLent = pickRes.picked;
    if (selfFleet && cmdrLent <= 0) {
      return { ok: false, reason: 'no_ready_gear', pilot };
    }
  }

  if (hasExplicitCmdrPick) {
    // Explicit cmdrPick: base fills the rest first up to fullBaseCount, then national helpers if still short
    const baseTopUp = Math.min(
      Math.max(0, fullBaseCount - leadCount),
      Math.max(0, targetTotal - leadCount - cmdrLent)
    );
    baseCount = leadCount + baseTopUp;
    const remainingNeed = Math.max(0, targetTotal - baseCount - cmdrLent);
    if (remainingNeed > 0 && totalAvailNationalHelpers > 0) {
      const lendRes = lendFleetsForAutoMission(
        workingPilot,
        sectorId,
        faction,
        ref.kind,
        remainingNeed,
        currentDay,
        adminConfig,
        undefined,
        { sourceId: ref.sourceId ?? undefined, skipCommanderLoans: true }
      );
      workingPilot = lendRes.pilot;
      if (lendRes.fleetGroups.length > 0) {
        fleetGroups = [...fleetGroups, ...lendRes.fleetGroups];
      }
      nationalLent = lendRes.nationalLent;
    }
  } else {
    // Default auto order: lead -> VSS Commander GEAR -> other (national) fleets -> base top-up
    const needForOther = Math.max(0, targetTotal - leadCount - cmdrLent);
    if (needForOther > 0 && totalAvailNationalHelpers > 0) {
      const lendRes = lendFleetsForAutoMission(
        workingPilot,
        sectorId,
        faction,
        ref.kind,
        needForOther,
        currentDay,
        adminConfig,
        undefined,
        { sourceId: ref.sourceId ?? undefined, skipCommanderLoans: true }
      );
      workingPilot = lendRes.pilot;
      if (lendRes.fleetGroups.length > 0) {
        fleetGroups = [...fleetGroups, ...lendRes.fleetGroups];
      }
      nationalLent = lendRes.nationalLent;
    }
    const baseTopUp = Math.min(
      Math.max(0, fullBaseCount - leadCount),
      Math.max(0, targetTotal - leadCount - cmdrLent - nationalLent)
    );
    baseCount = leadCount + baseTopUp;
  }

  const committedGroups = sliceCommittedGroups(baseGroupsFull, baseCount);
  baseCount = committedGroups.reduce((acc, g) => acc + g.total, 0);

  const ourStart = baseCount + nationalLent + cmdrLent;
  if (ourStart <= 0) {
    return { ok: false, reason: 'no_ready_gear', pilot };
  }

  // Reserve regular GEAR from each base group using BR-10 reserveBaseGear
  for (const cg of committedGroups) {
    if (cg.regularCount > 0) {
      workingPilot = reserveBaseGear(
        workingPilot,
        sectorId,
        cg.group,
        cg.regularCount,
        forceRef
      );
    }
  }

  const effectiveOurCount = Math.min(battleCeiling, ourStart + ownTvExtra);

  // Outcome roll using the NPC clash power ratio (seeded)
  let ourPower: number;
  if (fleetGroups.length === 0) {
    ourPower = computeAutoCommittedPower(
      sectorId,
      life,
      faction,
      effectiveOurCount,
      baseLifeCfg,
      adminConfig
    );
  } else {
    const supportCfg = sanitizeFleetSupportConfig(
      sanitizeFleetsConfig(adminConfig?.fleets).support
    );
    const effectiveBaseWithTv = Math.min(
      Math.max(0, battleCeiling - (nationalLent + cmdrLent)),
      baseCount + ownTvExtra
    );
    const basePowerPart =
      effectiveBaseWithTv > 0
        ? computeAutoCommittedPower(
            sectorId,
            life,
            faction,
            effectiveBaseWithTv,
            baseLifeCfg,
            adminConfig
          )
        : 5;
    const fleetPowerPart =
      nationalLent * supportCfg.powerPerGear +
      cmdrLent * supportCfg.commanderPowerPerGear;
    ourPower = Math.max(1, round2(basePowerPart + fleetPowerPart));
  }
  const enemyPower = computeAutoEnemyPower(enemyStart);
  const winProb = ourPower / (ourPower + enemyPower);
  const won = rng() < winProb;

  const loserPct = autoCfg.lossPctLoser;
  const winnerPct = autoCfg.lossPctWinner;
  const ourTotalLosses = won
    ? Math.min(ourStart, Math.floor((ourStart * winnerPct) / 100))
    : Math.min(ourStart, Math.ceil((ourStart * loserPct) / 100));
  const enemyTotalLosses = won
    ? Math.min(enemyStart, Math.ceil((enemyStart * loserPct) / 100))
    : Math.min(enemyStart, Math.floor((enemyStart * winnerPct) / 100));

  const rounds = Math.max(1, autoCfg.rounds);
  const hoursPerRound = Math.max(1, autoCfg.hoursPerRound);
  const rewardMult =
    ref.rewardMult ??
    (ref.kind === 'pirate'
      ? Math.max(0.1, adminConfig?.pirates?.rewardMult ?? 1.25)
      : BALANCE_CONFIG.rewardMultDefault);

  const cmdrKills =
    cmdrLent > 0 && ourStart > 0
      ? Math.round((enemyTotalLosses * cmdrLent) / ourStart)
      : undefined;

  const run: AutoMissionRun = {
    id: runId,
    sectorId,
    faction,
    kind: ref.kind,
    sourceId: ref.sourceId ?? null,
    ...(matchedMission ? { missionKind: matchedMission.kind } : {}),
    forceRef,
    committedGroups,
    ...(fleetGroups.length > 0 ? { fleetGroups } : {}),
    ...(cmdrLent > 0
      ? {
          cmdrGearSent: cmdrLent,
          totalGearSent: ourStart,
          ...(cmdrKills !== undefined ? { cmdrKills } : {}),
        }
      : {}),
    ...(selfFleet ? { selfFleetId: selfFleet.id } : {}),
    ourStart,
    enemyStart,
    enemyLevel,
    rewardMult,
    won,
    ourTotalLosses,
    enemyTotalLosses,
    round: 0,
    rounds,
    hoursPerRound,
    startedAtWorldDay: worldDayFloat,
    nextRoundWorldDay: worldDayFloat + hoursPerRound / 24,
    ourLeft: ourStart,
    enemyLeft: enemyStart,
    startedDay: currentDay,
  };

  const nextAutoRuns = [...(workingPilot.autoRuns ?? []), run];
  let nextBaseStates = workingPilot.baseStates;
  if (opts?.markLastAutoPatrol) {
    const curBs = nextBaseStates[sectorId];
    if (curBs) {
      const prevOrders = sanitizeBaseAutoOrders(curBs.autoOrders, autoCfg);
      nextBaseStates = {
        ...nextBaseStates,
        [sectorId]: {
          ...curBs,
          autoOrders: {
            ...prevOrders,
            lastAutoPatrolDay: currentDay,
          },
        },
      };
    }
  }

  return {
    ok: true,
    pilot: {
      ...workingPilot,
      baseStates: nextBaseStates,
      autoRuns: nextAutoRuns,
    },
    run,
  };
}

// ---------------------------------------------------------------------------
// ITEM 2 — Progress View
// ---------------------------------------------------------------------------

export function getAutoRunView(
  pilot: Pick<PilotAccount, 'autoRuns'>,
  sectorId?: string
): AutoRunViewItem[] {
  const runs = pilot.autoRuns ?? [];
  const filtered = sectorId
    ? runs.filter((r) => r.sectorId === sectorId)
    : runs;
  return filtered.map((r) => ({
    id: r.id,
    sectorId: r.sectorId,
    kind: r.kind,
    ourStart: r.ourStart,
    enemyStart: r.enemyStart,
    round: r.round,
    rounds: r.rounds,
    ourLeft: r.ourLeft,
    enemyLeft: r.enemyLeft,
    ...(r.round >= r.rounds ? { outcome: r.won ? 'win' : 'loss' } : {}),
  }));
}

// ---------------------------------------------------------------------------
// ITEM 3 — Finalize Auto Run (release, BR-11 losses, fund split w/o pilot, buffs, log)
// ---------------------------------------------------------------------------

function computeAutoRewardValue(
  enemyStart: number,
  enemyLevel: number,
  rewardMult: number,
  adminConfig?: Partial<AdminConfig> | null
): { valueCr: number; valueWp: number } {
  const softCapUnits = 6;
  const single = calculateSingleEnemyReward(enemyLevel, false);
  let rawCr = 0;
  let rawWp = 0;
  for (let i = 0; i < enemyStart; i++) {
    const weight = i < softCapUnits ? 1 : 0.5;
    rawCr += single.credits * weight;
    rawWp += single.warPoints * weight;
  }
  return {
    valueCr: Math.round(rawCr * rewardMult),
    valueWp: Math.round(rawWp),
  };
}

function applyAutoRunBr11Losses(
  pilot: PilotAccount,
  run: AutoMissionRun,
  finishDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  if (run.ourTotalLosses <= 0) return pilot;
  const bs = pilot.baseStates?.[run.sectorId];
  const life = bs?.life;
  const node = getMapNodeById(run.sectorId);
  if (!bs || !life || !node) return pilot;

  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const recoveryCfg = sanitizeGearRecoveryConfig(adminConfig?.gearRecovery);
  const mods = getBaseModifiers(
    {
      baseType: node.baseType,
      ...(node.baseTypeVariant ? { baseTypeVariant: node.baseTypeVariant } : {}),
      tier: life.tier,
      traits: life.traits,
      buildings: toCompletedBuildingInputs(life.buildings),
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    baseLifeCfg,
    adminConfig?.baseTypes
  );

  const garrisonRepairPct = mods.extra.garrisonRepairPct ?? 0;
  const nationRepairPct = getNationBuffsRepairTimePct(
    pilot,
    run.sectorId,
    'allied',
    adminConfig?.nationBuffs
  );
  const effRepairDays = computeEffectiveGearRepairDays(
    recoveryCfg.repairDays,
    mods.repairDaysMinus,
    garrisonRepairPct,
    nationRepairPct,
    adminConfig?.nationBuffs
  );
  const repairUntilDay = finishDay + effRepairDays;
  const restUntilDay = finishDay + recoveryCfg.pilotRestDays;

  let remainingLosses = run.ourTotalLosses;
  let nextLife: BaseLifeState = { ...life };
  let regularAffected = 0;
  let spareAffected = 0;

  // First apply losses to regular committed GEAR across groups (never permanently removed)
  for (const cg of run.committedGroups) {
    if (remainingLosses <= 0) break;
    if (cg.regularCount <= 0) continue;
    const want = Math.min(remainingLosses, cg.regularCount);
    const pool = getGroupPool(nextLife, cg.group);
    const rec = recordDestroyedInPool(pool, want, repairUntilDay, restUntilDay);
    nextLife = setGroupPool(nextLife, cg.group, rec.pool);
    regularAffected += rec.affected;
    remainingLosses -= rec.affected;
  }

  // Overflow hits spare GEAR slots (blocks slot for effRepairDays, no pilot rest)
  if (remainingLosses > 0) {
    const spareCommitted = run.committedGroups.reduce(
      (acc, cg) => acc + cg.spareCount,
      0
    );
    const takeSpare = Math.min(remainingLosses, spareCommitted);
    if (takeSpare > 0) {
      const nextSpares = recordDestroyedSpares(
        nextLife.spareDamagedUntil,
        takeSpare,
        repairUntilDay
      );
      if (nextSpares) {
        nextLife = { ...nextLife, spareDamagedUntil: nextSpares };
      }
      spareAffected += takeSpare;
      remainingLosses -= takeSpare;
    }
  }

  // Deduct normal repair fee from base fund (never touches commander credits)
  const totalAffected = regularAffected + spareAffected;
  if (totalAffected > 0) {
    const repairFeeBase = Math.max(
      0,
      Math.round(baseLifeCfg.garrison.repairFee)
    );
    const feePerUnit =
      mods.repairFeePct !== 0
        ? Math.round(
            applyReductionFloor(
              repairFeeBase,
              mods.repairFeePct,
              adminConfig?.nationBuffs
            )
          )
        : repairFeeBase;
    const totalFee = Math.round(totalAffected * feePerUnit);
    if (totalFee > 0) {
      nextLife = {
        ...nextLife,
        fund: Math.max(0, nextLife.fund - totalFee),
      };
    }
  }

  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [run.sectorId]: {
        ...bs,
        life: nextLife,
      },
    },
  };
}

export interface AutoRunFinalizeHooks {
  onApplyMissionWin?: (
    pilot: PilotAccount,
    sourceId: string,
    cfg: BaseLifeConfig,
    day: number,
    gearCount: number
  ) => PilotAccount;
  onSecurityJump?: (
    pilot: PilotAccount,
    sectorId: string,
    jumpKey: keyof BaseLifeConfig['security']['jumps'],
    cfg: BaseLifeConfig,
    gearCount?: number
  ) => PilotAccount;
  onRecordSecurityEvent?: (
    pilot: PilotAccount,
    sectorId: string,
    delta: { won?: number; lost?: number; patrol?: number },
    cfg: BaseLifeConfig
  ) => PilotAccount;
}

export const MAX_AUTO_RUN_HISTORY = 10;

export function sanitizeAutoRunHistory(
  raw: unknown
): BaseAutoRunHistoryEntry[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const out: BaseAutoRunHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const e = item as Partial<BaseAutoRunHistoryEntry>;
    if (
      e.kind !== 'patrol' &&
      e.kind !== 'pirate' &&
      e.kind !== 'mission'
    ) {
      continue;
    }
    const day =
      typeof e.day === 'number' && Number.isFinite(e.day) && e.day >= 0
        ? Math.floor(e.day)
        : 0;
    const missionKind: BaseMissionKind | undefined =
      e.missionKind === 'tuan_tra' ||
      e.missionKind === 'ho_tong' ||
      e.missionKind === 'trinh_sat' ||
      e.missionKind === 'truy_quet'
        ? e.missionKind
        : undefined;
    const shipsLost =
      typeof e.shipsLost === 'number' &&
      Number.isFinite(e.shipsLost) &&
      e.shipsLost >= 0
        ? Math.floor(e.shipsLost)
        : 0;
    const baseCr =
      typeof e.baseCr === 'number' &&
      Number.isFinite(e.baseCr) &&
      e.baseCr >= 0
        ? Math.round(e.baseCr)
        : 0;
    const cmdrGearSent =
      typeof e.cmdrGearSent === 'number' &&
      Number.isFinite(e.cmdrGearSent) &&
      e.cmdrGearSent > 0
        ? Math.floor(e.cmdrGearSent)
        : undefined;
    const totalGearSent =
      typeof e.totalGearSent === 'number' &&
      Number.isFinite(e.totalGearSent) &&
      e.totalGearSent > 0
        ? Math.floor(e.totalGearSent)
        : undefined;
    const cmdrKills =
      typeof e.cmdrKills === 'number' &&
      Number.isFinite(e.cmdrKills) &&
      e.cmdrKills >= 0
        ? Math.floor(e.cmdrKills)
        : undefined;
    const paidCr =
      typeof e.paidCr === 'number' &&
      Number.isFinite(e.paidCr) &&
      e.paidCr >= 0
        ? Math.round(e.paidCr)
        : undefined;
    const paidWp =
      typeof e.paidWp === 'number' &&
      Number.isFinite(e.paidWp) &&
      e.paidWp >= 0
        ? Math.round(e.paidWp)
        : undefined;
    const paidExp =
      typeof e.paidExp === 'number' &&
      Number.isFinite(e.paidExp) &&
      e.paidExp >= 0
        ? Math.round(e.paidExp)
        : undefined;
    out.push({
      day,
      kind: e.kind,
      ...(missionKind ? { missionKind } : {}),
      won: Boolean(e.won),
      shipsLost,
      baseCr,
      ...(cmdrGearSent !== undefined ? { cmdrGearSent } : {}),
      ...(totalGearSent !== undefined ? { totalGearSent } : {}),
      ...(cmdrKills !== undefined ? { cmdrKills } : {}),
      ...(paidCr !== undefined ? { paidCr } : {}),
      ...(paidWp !== undefined ? { paidWp } : {}),
      ...(paidExp !== undefined ? { paidExp } : {}),
    });
    if (out.length >= MAX_AUTO_RUN_HISTORY) break;
  }
  return out.length > 0 ? out : undefined;
}

export function finalizeAutoMissionRun(
  pilot: PilotAccount,
  run: AutoMissionRun,
  finishDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  hooks?: AutoRunFinalizeHooks
): { pilot: PilotAccount; news: WorldNewsEntry[]; baseCr: number } {
  const safeDay = Math.max(0, Math.floor(finishDay));
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);

  // 1. Release reserved base & lent fleet GEAR back to ready pools
  let nextPilot = releaseBaseGear(pilot, run.forceRef, run.sectorId);
  if (run.fleetGroups && run.fleetGroups.length > 0) {
    nextPilot = returnAutoMissionFleetGear(nextPilot, run.fleetGroups);
  }

  // 2. Apply BR-11 losses (repair + rest parallel, shared by size across base + lent fleets)
  if (run.fleetGroups && run.fleetGroups.length > 0) {
    const baseCommittedCount = run.committedGroups.reduce(
      (acc, g) => acc + g.total,
      0
    );
    const { baseLosses, fleetLossesById } = splitAutoMissionLossesBySize(
      run.ourTotalLosses,
      baseCommittedCount,
      run.fleetGroups
    );
    if (baseLosses > 0) {
      nextPilot = applyAutoRunBr11Losses(
        nextPilot,
        { ...run, ourTotalLosses: baseLosses },
        safeDay,
        adminConfig
      );
    }
    nextPilot = applyAutoMissionFleetLosses(
      nextPilot,
      run.fleetGroups,
      fleetLossesById,
      run.sectorId,
      safeDay,
      adminConfig
    );
  } else {
    nextPilot = applyAutoRunBr11Losses(nextPilot, run, safeDay, adminConfig);
  }

  // CMDR-1d2: Clean up any completed one-job commander loan for this run
  if (run.faction === 'allied' && (nextPilot.cmdrLoans?.length ?? 0) > 0) {
    nextPilot = pruneCompletedCommanderLoans(nextPilot, run.sourceId, safeDay);
  }

  // 3. Clear mission / pirate incident like a player win/loss
  if (run.kind === 'pirate') {
    if (run.sourceId && Array.isArray(nextPilot.pirateIncidents)) {
      nextPilot = {
        ...nextPilot,
        pirateIncidents: nextPilot.pirateIncidents.filter(
          (inc) => inc.id !== run.sourceId
        ),
      };
    }
    if (hooks?.onRecordSecurityEvent) {
      nextPilot = hooks.onRecordSecurityEvent(
        nextPilot,
        run.sectorId,
        run.won ? { won: 1 } : { lost: 1 },
        baseLifeCfg
      );
    }
  } else if (run.kind === 'mission' && run.sourceId) {
    if (run.won && hooks?.onApplyMissionWin) {
      nextPilot = hooks.onApplyMissionWin(
        nextPilot,
        run.sourceId,
        baseLifeCfg,
        safeDay,
        run.ourStart
      );
    } else {
      // Remove mission from base on loss (or fallback if no hook)
      const bs = nextPilot.baseStates?.[run.sectorId];
      if (bs?.life?.missions) {
        const remaining = bs.life.missions.filter((m) => m.id !== run.sourceId);
        const nextLife = { ...bs.life };
        if (remaining.length > 0) nextLife.missions = remaining;
        else delete nextLife.missions;
        nextPilot = {
          ...nextPilot,
          baseStates: {
            ...nextPilot.baseStates,
            [run.sectorId]: {
              ...bs,
              life: nextLife,
            },
          },
        };
      }
      if (!run.won && hooks?.onRecordSecurityEvent) {
        nextPilot = hooks.onRecordSecurityEvent(
          nextPilot,
          run.sectorId,
          { lost: 1 },
          baseLifeCfg
        );
      }
    }
  } else if (run.kind === 'patrol' && run.won && hooks?.onSecurityJump) {
    nextPilot = hooks.onSecurityJump(
      nextPilot,
      run.sectorId,
      'patrolWin',
      baseLifeCfg,
      run.ourStart
    );
  }

  const resolvedCmdrGearSent =
    run.cmdrGearSent ??
    (run.fleetGroups ?? []).reduce((acc, fg) => {
      if (fg.kind === 'commander') return acc + Math.max(0, Math.floor(fg.count));
      if (fg.kind === 'national') return acc;
      const fl = findFleetById(nextPilot, fg.fleetId);
      return isCommanderFleet(fl) ? acc + Math.max(0, Math.floor(fg.count)) : acc;
    }, 0);
  const resolvedTotalGearSent =
    run.totalGearSent ?? Math.max(1, Math.floor(run.ourStart));
  const resolvedCmdrKills =
    run.cmdrKills ??
    (resolvedCmdrGearSent > 0 && resolvedTotalGearSent > 0
      ? Math.round((run.enemyTotalLosses * resolvedCmdrGearSent) / resolvedTotalGearSent)
      : undefined);

  // 4. WIN money via applyBattleFund; CMDR-1d ITEM 4 + CMDR-1d3 ITEM 2 commander wallet share
  let baseCr = 0;
  let cmdrWalletCr = 0;
  let cmdrWalletWp = 0;
  let cmdrWalletExp = 0;
  const crBeforeSelfWallet = Math.max(0, Math.round(nextPilot.credits ?? 0));
  const resolveCmdrFleetMeta = () => {
    const firstCmdrFg = (run.fleetGroups ?? []).find(
      (fg) =>
        fg.kind === 'commander' ||
        isCommanderFleet(findFleetById(nextPilot, fg.fleetId))
    );
    const firstCmdrFleet = firstCmdrFg
      ? findFleetById(nextPilot, firstCmdrFg.fleetId)
      : null;
    return {
      fleetId: firstCmdrFleet?.id ?? firstCmdrFg?.fleetId,
      fleetLabel: firstCmdrFleet?.name ?? firstCmdrFg?.fleetId ?? 'CMDR',
    };
  };

  if (run.won) {
    const { valueCr, valueWp } = computeAutoRewardValue(
      run.enemyStart,
      run.enemyLevel,
      run.rewardMult,
      adminConfig
    );
    if (run.faction === 'allied') {
      const fundKind: 'patrol' | 'event' | 'mission' =
        run.kind === 'pirate'
          ? 'event'
          : run.kind === 'mission'
            ? 'mission'
            : 'patrol';
      const autoEnemyLevels = Array.from(
        { length: Math.max(0, Math.round(run.enemyStart)) },
        () => Math.max(1, Math.round(run.enemyLevel || 1))
      );
      const bfRes = applyBattleFund(
        nextPilot,
        {
          won: true,
          retreated: false,
          kind: fundKind,
          sectorId: run.sectorId,
          valueCr,
          valueWp,
          enemyLevels: autoEnemyLevels,
        },
        adminConfig,
        rng
      );
      nextPilot = bfRes.pilot;
      baseCr = bfRes.summary?.cr ?? 0;

      if (resolvedCmdrGearSent > 0 && resolvedTotalGearSent > 0) {
        let totalBookedCr = 0;
        let totalBookedWp = 0;

        if (bfRes.summary) {
          const paidBaseCr = Math.max(0, Math.round(bfRes.summary.cr));
          const paidTaxCr = Math.max(0, Math.round(bfRes.summary.taxCr));
          const paidBaseWp = Math.max(0, Math.round(bfRes.summary.wp));
          const paidTaxWp = Math.max(0, Math.round(bfRes.summary.taxWp));
          totalBookedCr = paidBaseCr + paidTaxCr;
          totalBookedWp = paidBaseWp + paidTaxWp;
          const ratio = Math.max(
            0,
            Math.min(1, resolvedCmdrGearSent / resolvedTotalGearSent)
          );
          const targetCmdrCr = Math.min(
            totalBookedCr,
            Math.round(totalBookedCr * ratio)
          );
          const targetCmdrWp = Math.min(
            totalBookedWp,
            Math.round(totalBookedWp * ratio)
          );

          let deductBaseCr = Math.min(paidBaseCr, Math.round(paidBaseCr * ratio));
          let deductTaxCr = Math.min(
            paidTaxCr,
            Math.max(0, targetCmdrCr - deductBaseCr)
          );
          if (deductBaseCr + deductTaxCr < targetCmdrCr) {
            const extra = targetCmdrCr - (deductBaseCr + deductTaxCr);
            const fromBase = Math.min(paidBaseCr - deductBaseCr, extra);
            deductBaseCr += fromBase;
            deductTaxCr += Math.min(paidTaxCr - deductTaxCr, extra - fromBase);
          }

          let deductBaseWp = Math.min(paidBaseWp, Math.round(paidBaseWp * ratio));
          let deductTaxWp = Math.min(
            paidTaxWp,
            Math.max(0, targetCmdrWp - deductBaseWp)
          );
          if (deductBaseWp + deductTaxWp < targetCmdrWp) {
            const extra = targetCmdrWp - (deductBaseWp + deductTaxWp);
            const fromBase = Math.min(paidBaseWp - deductBaseWp, extra);
            deductBaseWp += fromBase;
            deductTaxWp += Math.min(paidTaxWp - deductTaxWp, extra - fromBase);
          }

          const receiverId = bfRes.summary.sectorId;
          if (receiverId && (deductBaseCr > 0 || deductBaseWp > 0)) {
            const recBs = nextPilot.baseStates?.[receiverId];
            if (recBs?.life) {
              nextPilot = {
                ...nextPilot,
                baseStates: {
                  ...nextPilot.baseStates,
                  [receiverId]: {
                    ...recBs,
                    life: {
                      ...recBs.life,
                      fund: Math.max(0, recBs.life.fund - deductBaseCr),
                      fundWp: Math.max(
                        0,
                        (recBs.life.fundWp ?? 0) - deductBaseWp
                      ),
                    },
                  },
                },
              };
            }
          }
          if (deductTaxCr > 0 || deductTaxWp > 0) {
            nextPilot = {
              ...nextPilot,
              ...(deductTaxCr > 0
                ? {
                    nationFund: Math.max(
                      0,
                      (nextPilot.nationFund ?? 0) - deductTaxCr
                    ),
                  }
                : {}),
              ...(deductTaxWp > 0
                ? {
                    nationWp: Math.max(
                      0,
                      (nextPilot.nationWp ?? 0) - deductTaxWp
                    ),
                  }
                : {}),
            };
          }

          baseCr = Math.max(0, paidBaseCr - deductBaseCr);
        } else {
          // P2-11b ITEM 0b: Switches battleFund/economy only control base/nation fund split.
          // Still pay the commander wallet share of CR/WP using the same shareByKind formula.
          const nationCfg = sanitizeNationConfig(adminConfig?.nation);
          const share =
            nationCfg.battleFund.shareByKind[fundKind] ??
            nationCfg.battleFund.shareByKind.assault;
          const unitRng = (fn: () => number) => {
            const v = fn();
            if (!Number.isFinite(v) || v <= 0) return 0;
            if (v >= 1) return 1;
            return v;
          };
          const crPct =
            share.crMin === share.crMax
              ? share.crMin
              : share.crMin + unitRng(rng) * (share.crMax - share.crMin);
          const wpPct =
            share.wpMin === share.wpMax
              ? share.wpMin
              : share.wpMin + unitRng(rng) * (share.wpMax - share.wpMin);
          totalBookedCr = Math.round(valueCr * (crPct / 100));
          totalBookedWp = Math.round(valueWp * (wpPct / 100));
        }

        const winBattleRew = computeAutoBattleBaseRewards({
          enemyCount: run.enemyStart,
          enemyLevel: run.enemyLevel,
          won: true,
          enemyDestroyed: run.enemyStart,
          rewardMult: run.rewardMult,
          sectorId: run.sectorId,
          adminConfig,
          gearLevel: nextPilot.gears?.[nextPilot.activeGearId]?.level,
        });
        const meta = resolveCmdrFleetMeta();
        const walletRes = applyCommanderWalletRewardShare(
          nextPilot,
          {
            cr: totalBookedCr,
            wp: totalBookedWp,
            exp: winBattleRew.expGained,
            cmdrGearSent: resolvedCmdrGearSent,
            totalGearSent: resolvedTotalGearSent,
            fleetId: meta.fleetId,
            fleetLabel: meta.fleetLabel,
            sectorId: run.sectorId,
            day: safeDay,
            skipFleetLog: true,
          },
          adminConfig
        );
        nextPilot = walletRes.pilot;
        cmdrWalletCr = walletRes.cmdrCr;
        cmdrWalletWp = walletRes.cmdrWp;
        cmdrWalletExp = walletRes.cmdrExp;
      }
    } else {
      // Hostile base gets a base fund share directly (no commander/pilot share)
      const bs = nextPilot.baseStates?.[run.sectorId];
      if (bs?.life) {
        const hostileShareCr = Math.round(valueCr * 0.25);
        baseCr = hostileShareCr;
        nextPilot = {
          ...nextPilot,
          baseStates: {
            ...nextPilot.baseStates,
            [run.sectorId]: {
              ...bs,
              life: {
                ...bs.life,
                fund: bs.life.fund + hostileShareCr,
              },
            },
          },
        };
      }
    }
  } else if (
    run.faction === 'allied' &&
    resolvedCmdrGearSent > 0 &&
    resolvedTotalGearSent > 0
  ) {
    // CMDR-1d3 ITEM 2: Auto mission LOSS — pay commander share of normal defeat reward as new money
    const lossBattleRew = computeAutoBattleBaseRewards({
      enemyCount: run.enemyStart,
      enemyLevel: run.enemyLevel,
      won: false,
      enemyDestroyed: run.enemyTotalLosses,
      rewardMult: run.rewardMult,
      sectorId: run.sectorId,
      adminConfig,
      gearLevel: nextPilot.gears?.[nextPilot.activeGearId]?.level,
    });
    const meta = resolveCmdrFleetMeta();
    const walletRes = applyCommanderWalletRewardShare(
      nextPilot,
      {
        cr: lossBattleRew.creditsGained,
        wp: lossBattleRew.warPointsGained,
        exp: lossBattleRew.expGained,
        cmdrGearSent: resolvedCmdrGearSent,
        totalGearSent: resolvedTotalGearSent,
        fleetId: meta.fleetId,
        fleetLabel: meta.fleetLabel,
        sectorId: run.sectorId,
        day: safeDay,
        skipFleetLog: true,
      },
      adminConfig
    );
    nextPilot = walletRes.pilot;
    cmdrWalletCr = walletRes.cmdrCr;
    cmdrWalletWp = walletRes.cmdrWp;
    cmdrWalletExp = walletRes.cmdrExp;
  }

  // 5. Base buffs via addBaseBuffEvent (source 'auto': patrol win -> Tuần phòng, pirate win -> Truy quét, Cảnh giác / Sĩ khí)
  const isPirate = run.kind === 'pirate';
  const buffBattleKind = isPirate
    ? 'pirate'
    : run.kind === 'patrol' || run.missionKind === 'tuan_tra'
      ? 'patrol'
      : 'mission';
  nextPilot = addBaseBuffEvent(
    nextPilot,
    run.sectorId,
    {
      type: 'battle',
      source: 'auto',
      battleKind: buffBattleKind,
      holderOutcome: run.won ? 'win' : 'lose',
      isPirate,
    },
    safeDay,
    adminConfig?.baseBuffs
  );

  const autoBattleType: FleetBattleType =
    run.kind === 'pirate' || run.missionKind === 'truy_quet'
      ? 'pirate'
      : run.kind === 'patrol' || run.missionKind === 'tuan_tra'
        ? 'patrol'
        : run.missionKind === 'ho_tong'
          ? 'escort'
          : 'other';

  // CMDR-SELF-1 ITEM 4 + FLEET-LOG-1: Record fleet.selfStats & structured battle log for self runs
  if (run.selfFleetId && run.faction === 'allied') {
    const crAfterSelfWallet = Math.max(0, Math.round(nextPilot.credits ?? 0));
    const selfFl = findFleetById(nextPilot, run.selfFleetId);
    const fleetName = selfFl?.name ?? run.selfFleetId;
    const tfMeta = resolveFleetTaskForceMeta(nextPilot, run.selfFleetId);
    const baseVi = getFleetSectorDisplayName(run.sectorId, 'vi');
    const baseEn = getFleetSectorDisplayName(run.sectorId, 'en');
    const outcomeVi = run.won ? 'thắng' : 'thua';
    const outcomeEn = run.won ? 'victory' : 'defeat';
    const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
    const selfLogEntry: FleetLogEntry = {
      day: safeDay,
      faction: 'ally',
      fleetId: run.selfFleetId,
      kind: 'battle',
      params: {
        selfFight: true,
        fleetName,
        sectorId: run.sectorId,
        baseNameVi: baseVi,
        baseNameEn: baseEn,
        won: Boolean(run.won),
        cmdrCr: cmdrWalletCr,
        cmdrWp: cmdrWalletWp,
        cmdrExp: cmdrWalletExp,
        crBefore: crBeforeSelfWallet,
        crAfter: crAfterSelfWallet,
        ...(tfMeta.taskForceName ? { taskForceName: tfMeta.taskForceName } : {}),
      },
      textVi: `${fleetName} tự đánh tại ${baseVi}: ${outcomeVi}, +${cmdrWalletCr} CR, +${cmdrWalletWp} WP, +${cmdrWalletExp} EXP vào ví chỉ huy (CR ${crBeforeSelfWallet} → ${crAfterSelfWallet})`,
      textEn: `${fleetName} self-fought at ${baseEn}: ${outcomeEn}, +${cmdrWalletCr} CR, +${cmdrWalletWp} WP, +${cmdrWalletExp} EXP to commander wallet (CR ${crBeforeSelfWallet} → ${crAfterSelfWallet})`,
      battle: {
        day: safeDay,
        fleetId: run.selfFleetId,
        fleetName,
        ...tfMeta,
        baseId: run.sectorId,
        battleType: autoBattleType,
        won: Boolean(run.won),
        cr: cmdrWalletCr,
        wp: cmdrWalletWp,
        exp: cmdrWalletExp,
      },
    };

    const currentMonth = Math.max(1, Math.floor(nextPilot.campaignMonth || 1));
    const nextAlly = nextPilot.fleets?.ally.map((f) => {
      if (f.id !== run.selfFleetId) return f;
      const prev = f.selfStats;
      const nextStats =
        prev && prev.month === currentMonth
          ? {
              month: currentMonth,
              cr: prev.cr + cmdrWalletCr,
              wp: prev.wp + cmdrWalletWp,
              exp: prev.exp + cmdrWalletExp,
              battles: prev.battles + 1,
            }
          : {
              month: currentMonth,
              cr: cmdrWalletCr,
              wp: cmdrWalletWp,
              exp: cmdrWalletExp,
              battles: 1,
            };
      return { ...f, selfStats: nextStats };
    });

    nextPilot = {
      ...nextPilot,
      ...(nextAlly && nextPilot.fleets
        ? { fleets: { ...nextPilot.fleets, ally: nextAlly } }
        : {}),
      fleetLog: appendFleetLog(
        nextPilot.fleetLog,
        [selfLogEntry],
        fleetsCfg.fleetLogSize
      ),
    };
  } else if (run.faction === 'allied') {
    // FLEET-LOG-1: Structured battle entry for every Commander fleet participating in an auto mission (win or loss, even if reward == 0)
    const cmdrGrouped = new Map<
      string,
      { fleetId: string; fleetName: string; weight: number }
    >();
    for (const fg of run.fleetGroups ?? []) {
      const fl = findFleetById(nextPilot, fg.fleetId);
      const isCmdr = fg.kind === 'commander' || isCommanderFleet(fl);
      if (!isCmdr) continue;
      const count = Math.max(0, Math.floor(fg.count));
      if (count <= 0) continue;
      const prev = cmdrGrouped.get(fg.fleetId);
      if (prev) {
        prev.weight += count;
      } else {
        cmdrGrouped.set(fg.fleetId, {
          fleetId: fg.fleetId,
          fleetName: fl?.name ?? fg.fleetId,
          weight: count,
        });
      }
    }
    if (cmdrGrouped.size === 0 && resolvedCmdrGearSent > 0) {
      const meta = resolveCmdrFleetMeta();
      const fid = meta.fleetId ?? 'cmdr_reward';
      cmdrGrouped.set(fid, {
        fleetId: fid,
        fleetName: meta.fleetLabel,
        weight: Math.max(1, resolvedCmdrGearSent),
      });
    }
    if (cmdrGrouped.size > 0) {
      const splits = splitCommanderRewardsByWeight(
        Array.from(cmdrGrouped.values()),
        {
          cr: cmdrWalletCr,
          wp: cmdrWalletWp,
          exp: cmdrWalletExp,
        }
      );
      const baseVi = getFleetSectorDisplayName(run.sectorId, 'vi');
      const baseEn = getFleetSectorDisplayName(run.sectorId, 'en');
      const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
      const battleLogs: FleetLogEntry[] = splits.map((item) => {
        const tfMeta = resolveFleetTaskForceMeta(nextPilot, item.fleetId);
        return {
          day: safeDay,
          faction: 'ally',
          fleetId: item.fleetId,
          kind: 'battle',
          params: {
            fleetLabel: item.fleetName,
            fleetName: item.fleetName,
            sectorId: run.sectorId,
            baseNameVi: baseVi,
            baseNameEn: baseEn,
            won: Boolean(run.won),
            cmdrCr: item.cr,
            cmdrWp: item.wp,
            cmdrExp: item.exp,
            cmdrGearSent: item.weight,
            totalGearSent: resolvedTotalGearSent,
            ...(tfMeta.taskForceName ? { taskForceName: tfMeta.taskForceName } : {}),
          },
          textVi: `${item.fleetName}: +${item.cr} CR, +${item.wp} WP, +${item.exp} EXP vào ví chỉ huy`,
          textEn: `${item.fleetName}: +${item.cr} CR, +${item.wp} WP, +${item.exp} EXP to commander wallet`,
          battle: {
            day: safeDay,
            fleetId: item.fleetId,
            fleetName: item.fleetName,
            ...tfMeta,
            baseId: run.sectorId,
            battleType: autoBattleType,
            won: Boolean(run.won),
            cr: item.cr,
            wp: item.wp,
            exp: item.exp,
          },
        };
      });
      nextPilot = {
        ...nextPilot,
        fleetLog: appendFleetLog(
          nextPilot.fleetLog,
          battleLogs,
          fleetsCfg.fleetLogSize
        ),
      };
    }
  }

  // 6. News line in base log (allied bases, or visible log entry; suppressed for self runs)
  const news: WorldNewsEntry[] = [];
  if (run.faction === 'allied' && !run.selfFleetId) {
    news.push({
      day: safeDay,
      kind: 'mission',
      sectorId: run.sectorId,
      params: {
        missionKind: 'auto_run',
        autoKind: run.kind,
        won: run.won,
        ourStart: run.ourStart,
        enemyStart: run.enemyStart,
        ourLosses: run.ourTotalLosses,
        baseCr,
        ...(resolvedCmdrGearSent > 0
          ? {
              cmdrGearSent: resolvedCmdrGearSent,
              totalGearSent: resolvedTotalGearSent,
              ...(resolvedCmdrKills !== undefined
                ? { cmdrKills: resolvedCmdrKills }
                : {}),
              ...(cmdrWalletCr > 0 ? { cmdrCr: cmdrWalletCr } : {}),
              ...(cmdrWalletWp > 0 ? { cmdrWp: cmdrWalletWp } : {}),
              paidCr: cmdrWalletCr,
              paidWp: cmdrWalletWp,
              paidExp: cmdrWalletExp,
            }
          : {}),
      },
    });
  }

  // 7. Record per-base autoRunHistory (newest first, keep last 10)
  const historyBs = nextPilot.baseStates?.[run.sectorId];
  if (historyBs) {
    const entry: BaseAutoRunHistoryEntry = {
      day: safeDay,
      kind: run.kind,
      ...(run.missionKind ? { missionKind: run.missionKind } : {}),
      won: Boolean(run.won),
      shipsLost: Math.max(0, Math.floor(run.ourTotalLosses)),
      baseCr: Math.max(0, Math.round(baseCr)),
      ...(resolvedCmdrGearSent > 0
        ? {
            cmdrGearSent: resolvedCmdrGearSent,
            totalGearSent: resolvedTotalGearSent,
            ...(resolvedCmdrKills !== undefined
              ? { cmdrKills: resolvedCmdrKills }
              : {}),
            paidCr: cmdrWalletCr,
            paidWp: cmdrWalletWp,
            paidExp: cmdrWalletExp,
          }
        : {}),
    };
    const prevHistory = Array.isArray(historyBs.autoRunHistory)
      ? historyBs.autoRunHistory
      : [];
    const nextHistory = [entry, ...prevHistory].slice(0, MAX_AUTO_RUN_HISTORY);
    nextPilot = {
      ...nextPilot,
      baseStates: {
        ...nextPilot.baseStates,
        [run.sectorId]: {
          ...historyBs,
          autoRunHistory: nextHistory,
        },
      },
    };
  }

  return { pilot: nextPilot, news, baseCr };
}

// ---------------------------------------------------------------------------
// ITEM 2 — Advance Rounds (world hours) & Daily Triggers (Tự tuần tra + Expiries)
// ---------------------------------------------------------------------------

export interface AdvanceAutoRunsResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
  changed: boolean;
}

/**
 * Advances all active `pilot.autoRuns` up to `worldDayFloat` (ticks 1 round per `hoursPerRound` world hours)
 * and finalizes any run reaching `round >= rounds`.
 */
export function advanceAutoRunsToWorldDay(
  pilot: PilotAccount,
  worldDayFloat: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  hooks?: AutoRunFinalizeHooks
): AdvanceAutoRunsResult {
  const runs = pilot.autoRuns;
  if (!Array.isArray(runs) || runs.length === 0) {
    return { pilot, news: [], changed: false };
  }

  const safeWorldDay = Math.max(0, Number.isFinite(worldDayFloat) ? worldDayFloat : 0);
  const stillActive: AutoMissionRun[] = [];
  const finishedRuns: AutoMissionRun[] = [];
  let changed = false;

  for (const run of runs) {
    let cur = run;
    while (
      cur.round < cur.rounds &&
      safeWorldDay + 1e-9 >= cur.nextRoundWorldDay
    ) {
      const nextRound = cur.round + 1;
      const ourLostSoFar = Math.round(
        (cur.ourTotalLosses * nextRound) / cur.rounds
      );
      const enemyLostSoFar = Math.round(
        (cur.enemyTotalLosses * nextRound) / cur.rounds
      );
      cur = {
        ...cur,
        round: nextRound,
        nextRoundWorldDay: cur.nextRoundWorldDay + cur.hoursPerRound / 24,
        ourLeft: Math.max(0, cur.ourStart - ourLostSoFar),
        enemyLeft: Math.max(0, cur.enemyStart - enemyLostSoFar),
      };
      changed = true;
    }

    if (cur.round >= cur.rounds) {
      finishedRuns.push(cur);
      changed = true;
    } else {
      stillActive.push(cur);
    }
  }

  if (!changed) {
    return { pilot, news: [], changed: false };
  }

  let nextPilot: PilotAccount = {
    ...pilot,
    ...(stillActive.length > 0 ? { autoRuns: stillActive } : { autoRuns: undefined }),
  };
  if (stillActive.length === 0) {
    delete nextPilot.autoRuns;
  }

  const emittedNews: WorldNewsEntry[] = [];
  const finishDay = Math.floor(safeWorldDay);
  for (const finished of finishedRuns) {
    const res = finalizeAutoMissionRun(
      nextPilot,
      finished,
      finishDay,
      adminConfig,
      rng,
      hooks
    );
    nextPilot = res.pilot;
    if (res.news.length > 0) {
      emittedNews.push(...res.news);
    }
  }

  return { pilot: nextPilot, news: emittedNews, changed: true };
}

/**
 * Daily auto-mission triggers (called from `runLifeUpdate` & `spawnOnMonth`):
 * 1. Expires timed auto orders & applies manager besiege pause for Tự tuần tra.
 * 2. Launches auto runs for expiring combat missions (instead of silent drop).
 * 3. Launches auto runs for expiring pirate incidents (instead of unanswered penalty).
 * 4. Launches per-base Tự tuần tra every `autoPatrolEveryDays` for BOTH allied & hostile bases.
 * 5. Advances all active auto runs to `worldDayFloat` (or `day`).
 */
export function tickAutoMissionsForDay(
  pilot: PilotAccount,
  day: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  hooks?: AutoRunFinalizeHooks,
  worldDayFloatOverride?: number
): AdvanceAutoRunsResult {
  const autoCfg = sanitizeAutoMissionsConfig(adminConfig?.autoMissions);
  if (!autoCfg.switchOn) {
    return { pilot, news: [], changed: false };
  }

  const safeDay = Math.max(0, Math.floor(day));
  const worldDayFloat =
    typeof worldDayFloatOverride === 'number' &&
    Number.isFinite(worldDayFloatOverride)
      ? Math.max(safeDay, worldDayFloatOverride)
      : safeDay;

  let workingPilot = tickAutoOrdersForDay(pilot, safeDay, adminConfig);
  let changed = workingPilot !== pilot;
  const emittedNews: WorldNewsEntry[] = [];

  // 1. Expiring base combat missions -> start auto run instead of silent drop
  const nodes = getMapNodes();
  for (const node of nodes) {
    const bs = workingPilot.baseStates?.[node.id];
    const missions = bs?.life?.missions;
    if (!bs || !missions || missions.length === 0) continue;
    for (const m of missions) {
      if (m.expiresDay > safeDay) continue;
      if (m.kind === 'trinh_sat') continue;
      const started = startAutoMissionRun(
        workingPilot,
        {
          kind: 'mission',
          sectorId: node.id,
          sourceId: m.id,
        },
        adminConfig,
        rng,
        { worldDayFloat }
      );
      if (started.ok) {
        workingPilot = started.pilot;
        changed = true;
      }
    }
  }

  // 2. Expiring pirate incidents -> start auto run instead of unanswered penalty
  const currentMonth = Math.max(1, Math.floor(workingPilot.campaignMonth || 1));
  if (
    Array.isArray(workingPilot.pirateIncidents) &&
    workingPilot.pirateIncidents.length > 0
  ) {
    const incidentsSnapshot = [...workingPilot.pirateIncidents];
    for (const inc of incidentsSnapshot) {
      if (
        !inc ||
        typeof inc.nodeId !== 'string' ||
        !Number.isFinite(inc.expiresMonth) ||
        inc.expiresMonth > currentMonth
      ) {
        continue;
      }
      const bs = workingPilot.baseStates?.[inc.nodeId];
      if (!bs?.life) continue;
      const orders = sanitizeBaseAutoOrders(bs.autoOrders, autoCfg);
      if (!orders.pirate.on) continue;

      const started = startAutoMissionRun(
        workingPilot,
        {
          kind: 'pirate',
          sectorId: inc.nodeId,
          sourceId: inc.id,
          sizeOverride: inc.size,
        },
        adminConfig,
        rng,
        { worldDayFloat }
      );
      if (started.ok) {
        // Remove the expired incident from active list now that auto run owns it
        workingPilot = {
          ...started.pilot,
          pirateIncidents: (started.pilot.pirateIncidents ?? []).filter(
            (x) => x.id !== inc.id
          ),
        };
        changed = true;
      }
    }
  }

  // 3. Per-base Tự tuần tra every `autoPatrolEveryDays` for BOTH factions
  const everyDays = Math.max(1, autoCfg.autoPatrolEveryDays);
  if (safeDay > 0) {
    for (const node of nodes) {
      const bs = workingPilot.baseStates?.[node.id];
      if (!bs?.life) continue;
      const faction = getSectorFaction(workingPilot, node.id);
      if (faction !== 'allied' && faction !== 'hostile') continue;

      const orders = sanitizeBaseAutoOrders(bs.autoOrders, autoCfg);
      if (!orders.patrol.on) continue;

      let patrolFreqMult = 1;
      if (Array.isArray(bs.life.effectRows)) {
        for (const row of bs.life.effectRows) {
          if (row.key === 'patrolFreqMult' && Number.isFinite(row.value) && row.value > 0) {
            patrolFreqMult *= row.value;
          }
        }
      }
      const effEveryDays = Math.max(1, Math.round(everyDays / Math.max(0.1, patrolFreqMult)));

      const due =
        orders.lastAutoPatrolDay !== undefined
          ? safeDay - orders.lastAutoPatrolDay >= effEveryDays
          : safeDay % effEveryDays === 0;
      if (!due) continue;

      const started = startAutoMissionRun(
        workingPilot,
        { kind: 'patrol', sectorId: node.id },
        adminConfig,
        rng,
        { worldDayFloat, markLastAutoPatrol: true }
      );
      if (started.ok) {
        workingPilot = started.pilot;
        changed = true;
      }
    }
  }

  // 3.5. CMDR-SELF-1 ITEM 2: Idle commander fleets self-fight ("Tự đánh")
  const selfRes = runCommanderSelfFightForDay(
    workingPilot,
    safeDay,
    adminConfig,
    rng,
    worldDayFloat
  );
  if (selfRes.changed) {
    workingPilot = selfRes.pilot;
    changed = true;
  }

  // 4. Advance any active auto runs up to `worldDayFloat`
  const adv = advanceAutoRunsToWorldDay(
    workingPilot,
    worldDayFloat,
    adminConfig,
    rng,
    hooks
  );
  if (adv.changed) {
    workingPilot = adv.pilot;
    changed = true;
  }
  if (adv.news.length > 0) {
    emittedNews.push(...adv.news);
  }

  // 5. CMDR-1d2 ITEM 2: Ask the chỉ huy when allied bases are short of GEAR on upcoming jobs
  const helpCheck = checkCommanderHelpRequestsForDay(
    workingPilot,
    safeDay,
    adminConfig
  );
  if (helpCheck.createdIds.length > 0) {
    workingPilot = helpCheck.pilot;
    changed = true;
  }

  // Append emitted news to pilot.worldNews (capped by baseLifeCfg.newsSize)
  if (emittedNews.length > 0) {
    const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
    const newsCap = Math.max(0, Math.floor(baseLifeCfg.newsSize));
    const combined = [...(workingPilot.worldNews ?? []), ...emittedNews];
    const nextWorldNews =
      newsCap === 0
        ? []
        : combined.length > newsCap
          ? combined.slice(combined.length - newsCap)
          : combined;
    workingPilot = {
      ...workingPilot,
      worldNews: nextWorldNews,
    };
  }

  return { pilot: workingPilot, news: emittedNews, changed };
}

/**
 * ITEM 4 helper: Cancels an unfinished allied auto run and releases its BR-10 reservation,
 * returning the updated pilot and the cancelled run so `joinAutoRun` can launch a real battle
 * with the remaining units on both sides.
 */
export function cancelAutoRunForJoin(
  pilot: PilotAccount,
  runId: string
): { ok: boolean; pilot: PilotAccount; run?: AutoMissionRun } {
  const runs = pilot.autoRuns ?? [];
  const target = runs.find((r) => r.id === runId);
  if (!target) return { ok: false, pilot };
  if (target.faction !== 'allied') return { ok: false, pilot };
  if (target.round >= target.rounds) return { ok: false, pilot };

  const remainingRuns = runs.filter((r) => r.id !== runId);
  let nextPilot = releaseBaseGear(pilot, target.forceRef, target.sectorId);
  if (target.fleetGroups && target.fleetGroups.length > 0) {
    nextPilot = returnAutoMissionFleetGear(nextPilot, target.fleetGroups);
  }
  if (remainingRuns.length > 0) {
    nextPilot = { ...nextPilot, autoRuns: remainingRuns };
  } else {
    const rest = { ...nextPilot };
    delete rest.autoRuns;
    nextPilot = rest;
  }

  return { ok: true, pilot: nextPilot, run: target };
}
