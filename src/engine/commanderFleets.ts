import type {
  AdminConfig,
  BaseLifeConfig,
  CommanderFleetsConfig,
  CommanderUpkeepRecord,
  Fleet,
  FleetLogEntry,
  FleetRole,
  FleetStatus,
  FleetsConfig,
  Language,
  PilotAccount,
} from '../types/game';
import {
  assignAdmiral,
  assignFleetLeader,
  autoAssignAdmiralForFleet,
  ensurePilotAdmirals,
  resolveAdmiralById,
  type FleetLeaderActionResult,
} from './admirals';
import {
  createDetachment,
  formatDefaultDetachmentName,
  mergeDetachmentIntoSource,
  recallDetachment,
  tickDetachmentsForDay,
  transferLeader,
  type DetachmentActionResult,
  type TransferLeaderResult,
} from './detachments';
import {
  appendFleetLog,
  cloneCommanderEscortShareConfig,
  cloneCommanderFleetsConfig,
  cloneCommanderOpenRoadConfig,
  cloneCommanderOrderPriorityConfig,
  cloneCommanderSelfFightConfig,
  cloneFleetRanksConfig,
  cloneFleetSpeedMultConfig,
  cloneFleetSupportConfig,
  DEFAULT_COMMANDER_ESCORT_SHARE,
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_COMMANDER_OPEN_ROAD_CONFIG,
  DEFAULT_COMMANDER_ORDER_PRIORITY,
  DEFAULT_COMMANDER_SELF_FIGHT_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  DEFAULT_FLEET_RANKS_CONFIG,
  DEFAULT_FLEET_SPEED_MULT,
  DEFAULT_FLEET_SUPPORT_CONFIG,
  ensureCommanderEscortInit,
  findBlockedRoadPlan,
  FLEET_BATTLE_LOG_MAX_SIZE,
  FLEETS_MAX_NUM,
  fleetTotalGear,
  getCapitalLevelForFaction,
  getCapitalMkForFaction,
  getCapitalSectorIdForFaction,
  getCommanderFleets,
  getCommanderOrderPriorityMap,
  getCommanderPosition,
  getEffectiveCommanderFleetPriority,
  getEffectiveNationSharePct,
  getEscortFleetsForBattle,
  getFlagshipConfig,
  getFleetCommandSeatCounts,
  getFleetCommandSeatInfo,
  getFleetGearCap,
  getFleetSectorDisplayName,
  getFleetSelfRunReservedGear,
  getNationalFleets,
  getRegularGearPrice,
  hasStandingLoanForBase,
  isCommanderFleet,
  isFleetBattleOutcomeEntry,
  isFleetLeaderInTransit,
  isStandingCommanderLoan,
  joinEscort,
  leaveEscort,
  orderMove,
  pickUniqueFleetName,
  queryFleetBattleLog,
  reconcileFleetCommandSeats,
  repairOrphanAutoHelpBases,
  resolveCommanderEscortSharePct,
  runDailyCommanderEscortRefill,
  sanitizeCmdrEscortOrder,
  sanitizeCommanderEscortShareConfig,
  sanitizeCommanderFleetsConfig,
  sanitizeCommanderOpenRoadConfig,
  sanitizeCommanderOrderPriorityConfig,
  sanitizeCommanderSelfFightConfig,
  sanitizeCommanderUpkeepRecord,
  sanitizeFleetHireConfig,
  sanitizeFleetRanksConfig,
  sanitizeFleetSelfFightConfig,
  sanitizeFleetSelfFightStats,
  sanitizeFleetSpeedMultConfig,
  sanitizeFleetSupportConfig,
  sanitizeFleetsConfig,
  sanitizePilotCmdrEscortShare,
  sanitizePilotCmdrNationSharePct,
  setCommanderFleetOpenRoadOff,
  syncCapitalFleetPoolForCapGrowth,
  type BlockedRoadPlan,
  type EffectiveCommanderPriority,
  type FleetActionResult,
  type FleetBattleLogFilters,
  type FleetBattleLogQueryResult,
  type FleetBattleLogRow,
  type FleetBattleLogTotals,
  type FleetCommandSeatInfo,
  type FleetOrderOptions,
  type JoinEscortFleetResult,
  type JoinEscortResult,
} from './fleets';
import {
  applyAutoClashFleetLosses,
  applyCmdrHelpInboxHandler,
  applyCommanderWalletRewardShare,
  checkCommanderHelpRequestsForDay,
  computeCommanderRewardShare,
  createLoan,
  getCommanderLendable,
  getCommanderPickOptions,
  getFlyingGearForLoan,
  getGearAllocationView,
  isCommanderLoanActiveOnDay,
  loanMatchesPurpose,
  planAutoClashFleetSupport,
  previewLoan,
  pruneCompletedCommanderLoans,
  recallAllLoans,
  recallLoan,
  reserveCommanderPickForAutoMission,
  setLoanGear,
  type BaseCommanderAllocationRow,
  type CheckCommanderHelpRequestsResult,
  type CommanderAllocationTotals,
  type CommanderFleetAllocationRow,
  type CommanderLendableOffer,
  type CommanderLendableOptions,
  type CommanderLendableProvider,
  type CommanderLoanActionResult,
  type CommanderPickOptions,
  type FleetLentWhereEntry,
  type GearAllocationView,
  type LoanPreviewSnapshot,
  type PreviewLoanResult,
} from './fleetSupport';
import { getGroupReadiness } from './gearRecovery';
import {
  createInboxItem,
  registerInboxKindHandler,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
} from './nationInbox';
import { computeRoute } from './travel';
import { sanitizeWorldTimeConfig } from './worldClock';

export {
  applyAutoClashFleetLosses,
  applyCmdrHelpInboxHandler,
  applyCommanderWalletRewardShare,
  checkCommanderHelpRequestsForDay,
  cloneCommanderEscortShareConfig,
  cloneCommanderFleetsConfig,
  cloneCommanderOpenRoadConfig,
  cloneCommanderOrderPriorityConfig,
  cloneFleetSpeedMultConfig,
  assignFleetLeader,
  cloneFleetRanksConfig,
  cloneFleetSupportConfig,
  computeCommanderRewardShare,
  createDetachment,
  createLoan,
  DEFAULT_COMMANDER_ESCORT_SHARE,
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_COMMANDER_OPEN_ROAD_CONFIG,
  DEFAULT_COMMANDER_ORDER_PRIORITY,
  DEFAULT_COMMANDER_SELF_FIGHT_CONFIG,
  DEFAULT_FLEET_RANKS_CONFIG,
  DEFAULT_FLEET_SPEED_MULT,
  DEFAULT_FLEET_SUPPORT_CONFIG,
  ensureCommanderEscortInit,
  findBlockedRoadPlan,
  FLEET_BATTLE_LOG_MAX_SIZE,
  formatDefaultDetachmentName,
  getCommanderFleets,
  getCommanderLendable,
  getCommanderOrderPriorityMap,
  getCommanderPickOptions,
  getCommanderPosition,
  getEffectiveCommanderFleetPriority,
  getEffectiveNationSharePct,
  getEscortFleetsForBattle,
  getFleetCommandSeatCounts,
  getFleetCommandSeatInfo,
  getFleetGearCap,
  getFleetSelfRunReservedGear,
  getFlyingGearForLoan,
  getGearAllocationView,
  getNationalFleets,
  hasStandingLoanForBase,
  isCommanderFleet,
  isCommanderLoanActiveOnDay,
  isFleetBattleOutcomeEntry,
  isFleetLeaderInTransit,
  isStandingCommanderLoan,
  queryFleetBattleLog,
  type FleetBattleLogFilters,
  type FleetBattleLogQueryResult,
  type FleetBattleLogRow,
  type FleetBattleLogTotals,
  joinEscort,
  leaveEscort,
  loanMatchesPurpose,
  mergeDetachmentIntoSource,
  planAutoClashFleetSupport,
  previewLoan,
  pruneCompletedCommanderLoans,
  recallAllLoans,
  recallDetachment,
  recallLoan,
  reconcileFleetCommandSeats,
  repairOrphanAutoHelpBases,
  reserveCommanderPickForAutoMission,
  resolveCommanderEscortSharePct,
  runDailyCommanderEscortRefill,
  sanitizeCmdrEscortOrder,
  sanitizeCommanderEscortShareConfig,
  sanitizeCommanderFleetsConfig,
  sanitizeCommanderOpenRoadConfig,
  sanitizeCommanderOrderPriorityConfig,
  sanitizeCommanderSelfFightConfig,
  sanitizeCommanderUpkeepRecord,
  sanitizeFleetRanksConfig,
  sanitizeFleetSelfFightConfig,
  sanitizeFleetSelfFightStats,
  sanitizeFleetSpeedMultConfig,
  sanitizeFleetSupportConfig,
  sanitizePilotCmdrEscortShare,
  sanitizePilotCmdrNationSharePct,
  setCommanderFleetOpenRoadOff,
  setLoanGear,
  tickDetachmentsForDay,
  transferLeader,
  type BlockedRoadPlan,
  type DetachmentActionResult,
  type EffectiveCommanderPriority,
  type FleetCommandSeatInfo,
  type FleetLeaderActionResult,
  type TransferLeaderResult,
  type BaseCommanderAllocationRow,
  type CheckCommanderHelpRequestsResult,
  type CommanderAllocationTotals,
  type CommanderFleetAllocationRow,
  type CommanderLendableOffer,
  type CommanderLendableOptions,
  type CommanderLendableProvider,
  type CommanderLoanActionResult,
  type CommanderPickOptions,
  type FleetLentWhereEntry,
  type GearAllocationView,
  type JoinEscortFleetResult,
  type JoinEscortResult,
  type LoanPreviewSnapshot,
  type PreviewLoanResult,
};

export {
  createTaskForce,
  formatDefaultTaskForceName,
  getBaseDispatchStatus,
  pickBestFreeDetachmentLeader,
  previewTaskForce,
  recallTaskForce,
  renameTaskForce,
  tickTaskForcesForDay,
  type BaseDispatchStatus,
  type BaseDispatchStatusKind,
  type CreateTaskForceInput,
  type CreateTaskForceResult,
  type RecallTaskForceResult,
  type RenameTaskForceResult,
  type TaskForceLeaderCandidate,
  type TaskForceMemberInput,
  type TaskForceMemberPreview,
  type TaskForcePreviewResult,
  type TaskForceRefusalReason,
  type TaskForceWhenBusy,
} from './taskForces';

type FleetsConfigInput =
  | Partial<AdminConfig>
  | Partial<FleetsConfig>
  | null
  | undefined;

function extractFleetsCfg(raw?: FleetsConfigInput): FleetsConfig {
  if (!raw || typeof raw !== 'object') {
    return sanitizeFleetsConfig(undefined);
  }
  if ('fleets' in raw) {
    return sanitizeFleetsConfig((raw as Partial<AdminConfig>).fleets);
  }
  return sanitizeFleetsConfig(raw as Partial<FleetsConfig>);
}

function extractAdminCfg(raw?: FleetsConfigInput): Partial<AdminConfig> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  if ('fleets' in raw || 'baseLife' in raw || 'admirals' in raw || 'worldTime' in raw) {
    return raw as Partial<AdminConfig>;
  }
  return { fleets: sanitizeFleetsConfig(raw as Partial<FleetsConfig>) };
}

export interface CommanderPoolView {
  used: number;
  cap: number;
  free: number;
}

/**
 * CMDR-1a max commander fleets allowed for the player:
 * maxBase + maxPerMk * capitalMK + maxPer5Levels * floor(capitalLevel / 5)
 */
export function getCommanderMaxFleets(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  rawCfg?: FleetsConfigInput
): number {
  const fleetsCfg = extractFleetsCfg(rawCfg);
  const cmdrCfg: CommanderFleetsConfig = sanitizeCommanderFleetsConfig(
    fleetsCfg.commander
  );
  const mk = getCapitalMkForFaction(pilot, 'ally');
  const level = getCapitalLevelForFaction(pilot, 'ally');
  return Math.max(
    0,
    cmdrCfg.maxBase +
      cmdrCfg.maxPerMk * mk +
      cmdrCfg.maxPer5Levels * Math.floor(level / 5)
  );
}

/**
 * CMDR-1a commander GEAR pool summary:
 * - used: sum of GEAR (ready + damaged) across all commander fleets
 * - cap: poolBase + poolPerMk * capitalMK
 * - free: max(0, cap - used)
 */
export function getCommanderPoolView(
  pilot: Pick<PilotAccount, 'baseStates' | 'fleets'> | null | undefined,
  rawCfg?: FleetsConfigInput
): CommanderPoolView {
  const fleetsCfg = extractFleetsCfg(rawCfg);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const mk = getCapitalMkForFaction(pilot, 'ally');
  const cap = Math.max(0, cmdrCfg.poolBase + cmdrCfg.poolPerMk * mk);
  const cmdrFleets = getCommanderFleets(pilot?.fleets?.ally);
  const used = cmdrFleets.reduce((sum, f) => sum + fleetTotalGear(f), 0);
  const free = Math.max(0, cap - used);
  return { used, cap, free };
}

export interface CreateCommanderFleetOptions {
  name?: string;
  flagship?: string;
  maxGear?: number;
  admiralId?: string | null;
  autoAssignAdmiral?: boolean;
}

/**
 * CMDR-1a ITEM 3: Creates a new commander fleet at our capital with 0 GEAR.
 * Refused with `'max_fleets'` when commander fleet count >= getCommanderMaxFleets(pilot).
 * Admiral: uses given free allied admiral if valid & unassigned, else falls back to autoAssignAdmiralForFleet.
 */
export function createCommanderFleet(
  pilot: PilotAccount,
  opts: CreateCommanderFleetOptions = {},
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): FleetActionResult {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn) {
    return { ok: false, reason: 'disabled', pilot };
  }

  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg, rng);
  const fleetsState = synced.fleets!;
  const capitalId = getCapitalSectorIdForFaction(synced, 'ally');
  if (!capitalId) {
    return { ok: false, reason: 'no_capital', pilot: synced };
  }

  const currentCmdrCount = getCommanderFleets(fleetsState.ally).filter(
    (f) => !f.detachedFrom
  ).length;
  const maxFleets = getCommanderMaxFleets(synced, fleetsCfg);
  if (currentCmdrCount >= maxFleets) {
    return { ok: false, reason: 'max_fleets', pilot: synced };
  }

  const fs = getFlagshipConfig(opts.flagship, fleetsCfg);
  const maxGear =
    typeof opts.maxGear === 'number' &&
    Number.isFinite(opts.maxGear) &&
    opts.maxGear >= 0
      ? Math.min(FLEETS_MAX_NUM, Math.floor(opts.maxGear))
      : cmdrCfg.defaultMaxGear;

  const usedNames = new Set(
    fleetsState.ally.map((f) => f.name.toLowerCase())
  );
  const name = pickUniqueFleetName(
    'ally',
    usedNames,
    fleetsCfg,
    rng,
    opts.name,
    'CMDR-'
  );

  const newFleet: Fleet = {
    id: `fleet_cmdr_${Date.now().toString(36)}_${Math.floor(rng() * 10000)}`,
    name,
    faction: 'ally',
    kind: 'commander',
    maxGear,
    flagship: fs.id,
    role: 'reserve',
    status: 'capital',
    locationId: capitalId,
    pool: {
      ready: 0,
      damagedUntil: [],
      restUntil: [],
    },
    missionPct: { ...DEFAULT_FLEET_MISSION_PCT },
    autoOrders: false,
    admiralId: null,
  };

  let nextPilot: PilotAccount = {
    ...synced,
    fleets: {
      ...fleetsState,
      ally: [...fleetsState.ally, newFleet],
    },
  };
  let finalFleet = newFleet;

  let assignedGivenAdmiral = false;
  if (typeof opts.admiralId === 'string' && opts.admiralId.trim().length > 0) {
    const admState = ensurePilotAdmirals(nextPilot);
    const resolved = resolveAdmiralById(
      { admirals: admState },
      opts.admiralId.trim(),
      adminConfig?.admirals
    );
    if (resolved && resolved.faction === 'ally' && !resolved.fleetId) {
      const assignRes = assignAdmiral(
        { ...nextPilot, admirals: admState },
        newFleet.id,
        resolved.id,
        adminConfig?.admirals
      );
      if (assignRes.ok) {
        nextPilot = assignRes.pilot;
        finalFleet =
          nextPilot.fleets?.ally.find((f) => f.id === newFleet.id) ?? newFleet;
        assignedGivenAdmiral = true;
      }
    }
  }

  if (!assignedGivenAdmiral && opts.autoAssignAdmiral !== false) {
    const autoRes = autoAssignAdmiralForFleet(
      nextPilot,
      newFleet.id,
      adminConfig,
      { rng }
    );
    if (autoRes.ok) {
      nextPilot = autoRes.pilot;
      finalFleet =
        nextPilot.fleets?.ally.find((f) => f.id === newFleet.id) ?? newFleet;
    }
  }

  return {
    ok: true,
    fleet: finalFleet,
    pilot: nextPilot,
  };
}

export type HireCommanderGearReason =
  | 'disabled'
  | 'invalid_amount'
  | 'not_found'
  | 'wrong_kind'
  | 'busy'
  | 'over_max'
  | 'over_pool'
  | 'no_credits';

export interface HireCommanderGearResult {
  ok: boolean;
  reason?: HireCommanderGearReason;
  pilot: PilotAccount;
  fleet?: Fleet;
  hired?: number;
  cost?: number;
  unitPrice?: number;
}

/**
 * CMDR-1a ITEM 3: Hires `amount` GEAR directly into a commander fleet, paid from `pilot.credits`.
 * Price = getRegularGearPrice('commander', adminConfig) (default 4,500 CR per GEAR).
 */
export function hireCommanderGear(
  pilot: PilotAccount,
  fleetId: string,
  amount: number,
  adminConfig?:
    | Partial<AdminConfig>
    | {
        fleets?: Partial<FleetsConfig> | null;
        baseLife?: Partial<BaseLifeConfig> | null;
      }
    | null,
  opts?: { currentDay?: number }
): HireCommanderGearResult {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const hireCfg = sanitizeFleetHireConfig(fleetsCfg.hire);

  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn || !hireCfg.enabled) {
    return { ok: false, reason: 'disabled', pilot };
  }

  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    !Number.isInteger(amount) ||
    amount < 1
  ) {
    return { ok: false, reason: 'invalid_amount', pilot };
  }

  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const fleetsState = synced.fleets!;
  const target =
    fleetsState.ally.find((f) => f.id === fleetId) ??
    fleetsState.enemy.find((f) => f.id === fleetId) ??
    null;
  if (!target) {
    return { ok: false, reason: 'not_found', pilot: synced };
  }
  if (!isCommanderFleet(target)) {
    return { ok: false, reason: 'wrong_kind', pilot: synced };
  }
  if (
    target.status === 'moving' ||
    target.status === 'in_battle' ||
    target.status === 'joining'
  ) {
    return { ok: false, reason: 'busy', pilot: synced };
  }

  const fleetCap = getFleetGearCap(target, fleetsCfg);
  if (fleetTotalGear(target) + amount > fleetCap) {
    return { ok: false, reason: 'over_max', pilot: synced };
  }

  const poolView = getCommanderPoolView(synced, fleetsCfg);
  if (poolView.used + amount > poolView.cap) {
    return { ok: false, reason: 'over_pool', pilot: synced };
  }

  const unitPrice = getRegularGearPrice('commander', adminConfig);
  const cost = amount * unitPrice;
  const wallet = Math.max(0, Math.floor(synced.credits ?? 0));
  if (wallet < cost) {
    return { ok: false, reason: 'no_credits', pilot: synced, unitPrice, cost };
  }

  let updatedFleet: Fleet = target;
  const nextAlly = fleetsState.ally.map((f) => {
    if (f.id !== fleetId) return f;
    updatedFleet = {
      ...f,
      pool: {
        ...f.pool,
        ready: f.pool.ready + amount,
      },
    };
    return updatedFleet;
  });

  const day =
    opts?.currentDay !== undefined
      ? Math.max(0, Math.floor(opts.currentDay))
      : Math.max(0, Math.floor(synced.worldClock?.worldDay ?? 0));

  const logEntry: FleetLogEntry = {
    day,
    faction: 'ally',
    fleetId: target.id,
    kind: 'order_cmd',
    params: {
      action: 'hire_commander_gear',
      fleetName: target.name,
      amount,
      unitPrice,
      cost,
    },
    textVi: `Tuyển ${amount} GEAR cho ${target.name} · −${cost.toLocaleString('vi-VN')} CR (ví chỉ huy)`,
    textEn: `Hired ${amount} GEAR for ${target.name} · −${cost.toLocaleString('en-US')} CR (commander wallet)`,
  };

  const nextPilot: PilotAccount = {
    ...synced,
    credits: Math.max(0, wallet - cost),
    fleets: {
      ...fleetsState,
      ally: nextAlly,
    },
    fleetLog: appendFleetLog(
      synced.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  return {
    ok: true,
    pilot: nextPilot,
    fleet: updatedFleet,
    hired: amount,
    cost,
    unitPrice,
  };
}

/**
 * CMDR-1a ITEM 3: Updates `fleet.maxGear` (commander kind only).
 * Setting below current GEAR count is allowed and simply blocks further hiring/transfers in.
 */
export function setFleetMaxGear(
  pilot: PilotAccount,
  fleetId: string,
  maxGear: number,
  rawCfg?: FleetsConfigInput
): FleetActionResult {
  const fleetsCfg = extractFleetsCfg(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const fleetsState = synced.fleets!;

  if (
    typeof maxGear !== 'number' ||
    !Number.isFinite(maxGear) ||
    !Number.isInteger(maxGear) ||
    maxGear < 0
  ) {
    return { ok: false, reason: 'invalid_amount', pilot: synced };
  }

  const target =
    fleetsState.ally.find((f) => f.id === fleetId) ??
    fleetsState.enemy.find((f) => f.id === fleetId) ??
    null;
  if (!target) {
    return { ok: false, reason: 'not_found', pilot: synced };
  }
  if (!isCommanderFleet(target)) {
    return { ok: false, reason: 'wrong_kind', pilot: synced };
  }

  const clampedMax = Math.min(FLEETS_MAX_NUM, Math.floor(maxGear));
  let updatedFleet: Fleet = target;
  const nextAlly = fleetsState.ally.map((f) => {
    if (f.id !== fleetId) return f;
    updatedFleet = {
      ...f,
      maxGear: clampedMax,
    };
    return updatedFleet;
  });

  return {
    ok: true,
    fleet: updatedFleet,
    pilot: {
      ...synced,
      fleets: {
        ...fleetsState,
        ally: nextAlly,
      },
    },
  };
}

export interface CommanderUpkeepTickResult {
  pilot: PilotAccount;
  chargedMonths: number;
  totalGear: number;
  totalCost: number;
  walletPaid: number;
  nationPaid: number;
  nationInPlace: number;
  debtAdded: number;
  fundShort: boolean;
  capHit: boolean;
}

export interface CommanderUpkeepOpenProposalView {
  id: string;
  newPct: number;
  deadlineDay: number;
}

export interface CommanderUpkeepView {
  perMonthCost: number;
  sharePct: number;
  nationPart: number;
  walletPart: number;
  capRemaining: number;
  walletEnough: boolean;
  last: CommanderUpkeepRecord | null;
  openProposal: CommanderUpkeepOpenProposalView | null;
}

/**
 * CMDR-1c2 ITEM 3 & ITEM 4: Monthly keep cost for all commander fleet GEAR (ready + damaged).
 * - Runs once per world month crossed (`completedWorldMonths = floor(day / daysPerMonth)`).
 * - When `fleets.lastCmdrUpkeepMonth` is undefined (old saves), anchors to the CURRENT month
 *   without charging for past months.
 * - Nation share = round(cost * effectiveShare / 100), capped by monthly cap (x months) and nationFund.
 * - Fund short moves missing share to wallet (nothing disbanded) and proposes a council share cut.
 * - Wallet pays min(wallet, cost - nationPaid); if short, nation pays IN PLACE within remaining cap & fund.
 * - Any remaining unpaid cost is added to `pilot.commanderDebt`. Wallet & nationFund never go below 0.
 */
export function runMonthlyCommanderUpkeep(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): CommanderUpkeepTickResult {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);

  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn || !pilot.fleets) {
    return {
      pilot,
      chargedMonths: 0,
      totalGear: 0,
      totalCost: 0,
      walletPaid: 0,
      nationPaid: 0,
      nationInPlace: 0,
      debtAdded: 0,
      fundShort: false,
      capHit: false,
    };
  }

  const safeDay = Math.max(0, Math.floor(currentDay));
  const daysPerMonth = Math.max(
    1,
    sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth
  );
  const currentMonth = Math.floor((safeDay + 1e-9) / daysPerMonth);
  const prevMonth = pilot.fleets.lastCmdrUpkeepMonth;

  // First sight on an old save: anchor to CURRENT month so past months are never back-charged.
  if (prevMonth === undefined) {
    return {
      pilot: {
        ...pilot,
        fleets: {
          ...pilot.fleets,
          lastCmdrUpkeepMonth: currentMonth,
        },
      },
      chargedMonths: 0,
      totalGear: 0,
      totalCost: 0,
      walletPaid: 0,
      nationPaid: 0,
      nationInPlace: 0,
      debtAdded: 0,
      fundShort: false,
      capHit: false,
    };
  }

  if (currentMonth <= prevMonth) {
    return {
      pilot,
      chargedMonths: 0,
      totalGear: 0,
      totalCost: 0,
      walletPaid: 0,
      nationPaid: 0,
      nationInPlace: 0,
      debtAdded: 0,
      fundShort: false,
      capHit: false,
    };
  }

  const monthsCrossed = currentMonth - prevMonth;
  const cmdrFleets = getCommanderFleets(pilot.fleets.ally);
  const totalGear = cmdrFleets.reduce((sum, f) => sum + fleetTotalGear(f), 0);
  const perMonthCost = totalGear * Math.max(0, cmdrCfg.upkeepPerGearMonth);
  const totalCost = perMonthCost * monthsCrossed;

  if (totalCost <= 0) {
    return {
      pilot: {
        ...pilot,
        fleets: {
          ...pilot.fleets,
          lastCmdrUpkeepMonth: currentMonth,
        },
      },
      chargedMonths: monthsCrossed,
      totalGear,
      totalCost: 0,
      walletPaid: 0,
      nationPaid: 0,
      nationInPlace: 0,
      debtAdded: 0,
      fundShort: false,
      capHit: false,
    };
  }

  const effectiveShare = getEffectiveNationSharePct(pilot, adminConfig);
  const totalCap = Math.max(0, cmdrCfg.nationMonthlyCapCr) * monthsCrossed;
  const nationWantedPerMonth = Math.round((perMonthCost * effectiveShare) / 100);
  const nationWanted = nationWantedPerMonth * monthsCrossed;
  const nationAfterCap = Math.min(nationWanted, totalCap);

  const currentNationFund = Math.max(0, Math.floor(pilot.nationFund ?? 0));
  const nationPaid = Math.min(nationAfterCap, currentNationFund);
  const fundShort = nationPaid < nationAfterCap;

  const walletWanted = Math.max(0, totalCost - nationPaid);
  const currentWallet = Math.max(0, Math.floor(pilot.credits ?? 0));
  const walletPaid = Math.min(currentWallet, walletWanted);
  const walletMissing = Math.max(0, walletWanted - walletPaid);

  const capRemainingAfterShare = Math.max(0, totalCap - nationPaid);
  const fundRemainingAfterShare = Math.max(0, currentNationFund - nationPaid);
  const nationInPlace =
    walletMissing > 0
      ? Math.min(walletMissing, capRemainingAfterShare, fundRemainingAfterShare)
      : 0;

  const capHit =
    nationWanted > totalCap ||
    (walletMissing > 0 &&
      capRemainingAfterShare < Math.min(walletMissing, fundRemainingAfterShare));

  const debtAdded = Math.max(
    0,
    totalCost - nationPaid - walletPaid - nationInPlace
  );
  const nextWallet = Math.max(0, currentWallet - walletPaid);
  const nextNationFund = Math.max(
    0,
    currentNationFund - nationPaid - nationInPlace
  );
  const nextDebt = Math.max(0, Math.round(pilot.commanderDebt ?? 0)) + debtAdded;

  const lastCmdrUpkeep: CommanderUpkeepRecord = {
    day: safeDay,
    cost: totalCost,
    nationPaid,
    walletPaid,
    nationInPlace,
    debtAdded,
    fundShort,
    capHit,
  };

  const logEntry: FleetLogEntry = {
    day: safeDay,
    faction: 'ally',
    fleetId: 'commander_all',
    kind: 'order_auto',
    params: {
      action: 'commander_upkeep',
      totalGear,
      monthsCrossed,
      totalCost,
      walletPaid,
      nationPaid,
      nationInPlace,
      debtAdded,
      fundShort,
      capHit,
      month: currentMonth,
    },
    textVi: `Duy trì ${totalGear} GEAR Hạm đội Chỉ huy: −${walletPaid.toLocaleString('vi-VN')} CR ví chỉ huy, −${nationPaid.toLocaleString('vi-VN')} CR quỹ quốc gia${nationInPlace > 0 ? `, quốc gia trả thay −${nationInPlace.toLocaleString('vi-VN')} CR` : ''}${debtAdded > 0 ? ` (+${debtAdded.toLocaleString('vi-VN')} CR nợ)` : ''}`,
    textEn: `Commander fleet upkeep (${totalGear} GEAR): −${walletPaid.toLocaleString('en-US')} CR wallet, −${nationPaid.toLocaleString('en-US')} CR nation fund${nationInPlace > 0 ? `, nation in place −${nationInPlace.toLocaleString('en-US')} CR` : ''}${debtAdded > 0 ? ` (+${debtAdded.toLocaleString('en-US')} CR debt)` : ''}`,
  };

  let nextPilot: PilotAccount = {
    ...pilot,
    credits: nextWallet,
    nationFund: nextNationFund,
    ...(nextDebt > 0 ? { commanderDebt: nextDebt } : {}),
    fleets: {
      ...pilot.fleets,
      lastCmdrUpkeepMonth: currentMonth,
      lastCmdrUpkeep,
    },
    fleetLog: appendFleetLog(
      pilot.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  // CMDR-1c2 ITEM 4: When nation fund was short and effective share > 0, propose lowering share once.
  if (fundShort && effectiveShare > 0) {
    const hasOpenProposal = (nextPilot.nationInbox?.items ?? []).some(
      (it) => it.kind === 'council_cmdr_share' && it.status === 'open'
    );
    if (!hasOpenProposal) {
      const newPct = Math.max(
        0,
        Math.min(
          effectiveShare,
          Math.floor((effectiveShare * cmdrCfg.councilProposalFactorPct) / 100)
        )
      );
      const textVi = `Hội đồng: quỹ quốc gia thiếu. Đề xuất giảm phần quốc gia xuống ${newPct}%.`;
      const textEn = `Council: national fund is short. Proposal to lower nation share to ${newPct}%.`;
      const created = createInboxItem(
        nextPilot,
        {
          kind: 'council_cmdr_share',
          action: 'council_policy',
          createdDay: safeDay,
          deadlineDay: safeDay + Math.max(1, cmdrCfg.councilProposalDays),
          councilPick: 'approve',
          risk: 'safe',
          payload: {
            newPct,
            oldPct: effectiveShare,
            textVi,
            textEn,
          },
        },
        adminConfig?.nation
      );
      nextPilot = created.pilot;
    }
  }

  return {
    pilot: nextPilot,
    chargedMonths: monthsCrossed,
    totalGear,
    totalCost,
    walletPaid,
    nationPaid,
    nationInPlace,
    debtAdded,
    fundShort,
    capHit,
  };
}

/**
 * CMDR-1c2 ITEM 3: Read-only summary of monthly commander upkeep funding for the UI.
 */
export function getCommanderUpkeepView(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null
): CommanderUpkeepView {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const cmdrFleets = getCommanderFleets(pilot.fleets?.ally);
  const totalGear = cmdrFleets.reduce((sum, f) => sum + fleetTotalGear(f), 0);
  const perMonthCost = totalGear * Math.max(0, cmdrCfg.upkeepPerGearMonth);
  const sharePct = getEffectiveNationSharePct(pilot, adminConfig);
  const nationWanted = Math.round((perMonthCost * sharePct) / 100);
  const monthlyCap = Math.max(0, cmdrCfg.nationMonthlyCapCr);
  const nationPart = Math.min(nationWanted, monthlyCap);
  const walletPart = Math.max(0, perMonthCost - nationPart);
  const capRemaining = Math.max(0, monthlyCap - nationPart);
  const currentWallet = Math.max(0, Math.floor(pilot.credits ?? 0));
  const walletEnough = currentWallet >= walletPart;
  const last = pilot.fleets?.lastCmdrUpkeep ?? null;

  const openItem = (pilot.nationInbox?.items ?? []).find(
    (it) => it.kind === 'council_cmdr_share' && it.status === 'open'
  );
  let openProposal: CommanderUpkeepOpenProposalView | null = null;
  if (openItem) {
    const rawNew = (openItem.payload as { newPct?: unknown } | undefined)
      ?.newPct;
    const newPct =
      typeof rawNew === 'number' && Number.isFinite(rawNew)
        ? Math.max(0, Math.min(100, Math.floor(rawNew)))
        : 0;
    openProposal = {
      id: openItem.id,
      newPct,
      deadlineDay: openItem.deadlineDay,
    };
  }

  return {
    perMonthCost,
    sharePct,
    nationPart,
    walletPart,
    capRemaining,
    walletEnough,
    last,
    openProposal,
  };
}

/**
 * CMDR-1c2 ITEM 4: Inbox handler for `'council_cmdr_share'` proposals.
 * - Approve: lowers `pilot.cmdrNationSharePct` to `min(currentEffective, newPct)` (never raises).
 * - Reject: leaves `pilot.cmdrNationSharePct` unchanged.
 */
export function applyCouncilCmdrShareInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice } = ctx;
  if (choice === 'reject') {
    return { ok: true, status: 'rejected', pilot };
  }
  if (choice !== 'approve') {
    return { ok: false, reason: 'invalid_choice' };
  }
  const rawPayload = item.payload as
    | { newPct?: unknown; oldPct?: unknown }
    | undefined;
  const rawNewPct =
    typeof rawPayload?.newPct === 'number' && Number.isFinite(rawPayload.newPct)
      ? Math.max(0, Math.min(100, Math.floor(rawPayload.newPct)))
      : null;
  if (rawNewPct === null) {
    return { ok: false, reason: 'invalid_choice' };
  }
  const currentOverride = sanitizePilotCmdrNationSharePct(
    pilot.cmdrNationSharePct
  );
  const fallbackEffective =
    typeof rawPayload?.oldPct === 'number' && Number.isFinite(rawPayload.oldPct)
      ? Math.max(0, Math.min(100, Math.round(rawPayload.oldPct)))
      : DEFAULT_COMMANDER_FLEETS_CONFIG.upkeepNationPct;
  const currentEffective =
    currentOverride !== undefined ? currentOverride : fallbackEffective;
  const nextSharePct = Math.min(currentEffective, rawNewPct);
  return {
    ok: true,
    status: 'approved',
    pilot: {
      ...pilot,
      cmdrNationSharePct: nextSharePct,
    },
  };
}

registerInboxKindHandler(
  'council_cmdr_share',
  applyCouncilCmdrShareInboxHandler
);

export type PayCommanderDebtReason = 'no_debt' | 'invalid_amount' | 'no_credits';

export interface PayCommanderDebtResult {
  ok: boolean;
  reason?: PayCommanderDebtReason;
  pilot: PilotAccount;
  paid: number;
  remainingDebt: number;
}

/**
 * CMDR-1a ITEM 6: Manual commander debt repayment (wallet -> nation fund, debt down).
 * Never runs automatically.
 */
export function payCommanderDebt(
  pilot: PilotAccount,
  amount: number,
  rawCfg?: FleetsConfigInput,
  opts?: { currentDay?: number }
): PayCommanderDebtResult {
  const currentDebt = Math.max(0, Math.round(pilot.commanderDebt ?? 0));
  if (currentDebt <= 0) {
    return { ok: false, reason: 'no_debt', pilot, paid: 0, remainingDebt: 0 };
  }
  if (
    typeof amount !== 'number' ||
    !Number.isFinite(amount) ||
    Math.floor(amount) < 1
  ) {
    return {
      ok: false,
      reason: 'invalid_amount',
      pilot,
      paid: 0,
      remainingDebt: currentDebt,
    };
  }

  const toPay = Math.min(Math.floor(amount), currentDebt);
  const wallet = Math.max(0, Math.floor(pilot.credits ?? 0));
  if (wallet < toPay) {
    return {
      ok: false,
      reason: 'no_credits',
      pilot,
      paid: 0,
      remainingDebt: currentDebt,
    };
  }

  const nextDebt = Math.max(0, currentDebt - toPay);
  const nextWallet = Math.max(0, wallet - toPay);
  const nextNationFund = Math.max(0, Math.round(pilot.nationFund ?? 0)) + toPay;
  const fleetsCfg = extractFleetsCfg(rawCfg);
  const day =
    opts?.currentDay !== undefined
      ? Math.max(0, Math.floor(opts.currentDay))
      : Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const logEntry: FleetLogEntry = {
    day,
    faction: 'ally',
    fleetId: 'commander_all',
    kind: 'order_cmd',
    params: {
      action: 'pay_commander_debt',
      paid: toPay,
      remainingDebt: nextDebt,
    },
    textVi: `Trả nợ duy trì Hạm đội Chỉ huy: −${toPay.toLocaleString('vi-VN')} CR (còn nợ ${nextDebt.toLocaleString('vi-VN')} CR)`,
    textEn: `Paid commander fleet upkeep debt: −${toPay.toLocaleString('en-US')} CR (${nextDebt.toLocaleString('en-US')} CR remaining)`,
  };

  const nextPilot: PilotAccount = {
    ...pilot,
    credits: nextWallet,
    nationFund: nextNationFund,
    commanderDebt: nextDebt > 0 ? nextDebt : undefined,
    fleetLog: appendFleetLog(
      pilot.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  // Unused helper reference guard kept clean via extractAdminCfg if needed externally
  void extractAdminCfg;

  return {
    ok: true,
    pilot: nextPilot,
    paid: toPay,
    remainingDebt: nextDebt,
  };
}

// ---------------------------------------------------------------------------
// CMDR-1b ITEM 3 & ITEM 5: Escort Order, Escort Count, Batch Dispatch & Views
// ---------------------------------------------------------------------------

export interface SetEscortOrderResult {
  ok: boolean;
  pilot: PilotAccount;
  order: string[];
}

/**
 * CMDR-1b ITEM 3: Updates the commander escort priority order (`pilot.cmdrEscortOrder`).
 * First in order = first into battle. Any escort fleet omitted from `ids` is preserved at the end.
 */
export function setEscortOrder(
  pilot: PilotAccount,
  ids: readonly string[],
  rawCfg?: FleetsConfigInput
): SetEscortOrderResult {
  const fleetsCfg = extractFleetsCfg(rawCfg);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const allyFleets = synced.fleets?.ally ?? [];
  const baseOrder = sanitizeCmdrEscortOrder(
    synced.cmdrEscortOrder ?? [],
    allyFleets
  ) ?? [];
  const mergedInput = [...ids, ...baseOrder];
  const nextOrder = sanitizeCmdrEscortOrder(mergedInput, allyFleets) ?? [];
  return {
    ok: true,
    order: nextOrder,
    pilot: {
      ...synced,
      cmdrEscortOrder: nextOrder,
    },
  };
}

export interface SetEscortCountResult {
  ok: boolean;
  reason?: string;
  pilot: PilotAccount;
  targetCount: number;
  joinedIds: string[];
  leftIds: string[];
}

/**
 * CMDR-1b ITEM 3: Adjusts the target escort size `n` (clamped to `min(escortMin, total)..total`).
 * - Raise: joins waiting fleets at the capital first (list order), then other idle (`at_base`) fleets.
 * - Lower: sends the last fleets in `cmdrEscortOrder` back to the capital as `'reserve'`.
 */
export function setEscortCount(
  pilot: PilotAccount,
  n: number,
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null
): SetEscortCountResult {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!fleetsCfg.switchOn || !cmdrCfg.switchOn) {
    return {
      ok: false,
      reason: 'disabled',
      pilot,
      targetCount: 0,
      joinedIds: [],
      leftIds: [],
    };
  }

  let curPilot = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const cmdrFleets = getCommanderFleets(curPilot.fleets?.ally);
  const total = cmdrFleets.length;
  const minRequired = Math.min(cmdrCfg.escortMin, total);
  const rawN = Number.isFinite(n) ? Math.floor(n) : minRequired;
  const targetCount = Math.max(minRequired, Math.min(total, rawN));

  const currentCount = cmdrFleets.filter(
    (f) =>
      f.status === 'escort' ||
      f.status === 'joining' ||
      (f.status === 'in_battle' && f.preBattleStatus === 'escort')
  ).length;

  const joinedIds: string[] = [];
  const leftIds: string[] = [];

  if (targetCount > currentCount) {
    let need = targetCount - currentCount;
    const capitalIdle = cmdrFleets.filter(
      (f) => f.status === 'capital' && f.flagshipChangeUntil === undefined
    );
    const otherIdle = cmdrFleets.filter(
      (f) => f.status === 'at_base' && f.flagshipChangeUntil === undefined
    );
    const candidates = [...capitalIdle, ...otherIdle];
    for (const fleet of candidates) {
      if (need <= 0) break;
      const res = joinEscort(
        curPilot,
        [fleet.id],
        currentDay,
        effectiveAdminCfg
      );
      if (res.ok) {
        curPilot = res.pilot;
        joinedIds.push(fleet.id);
        need -= 1;
      }
    }
  } else if (targetCount < currentCount) {
    const capitalId = getCapitalSectorIdForFaction(curPilot, 'ally');
    if (capitalId) {
      let drop = currentCount - targetCount;
      const order =
        sanitizeCmdrEscortOrder(
          curPilot.cmdrEscortOrder ?? [],
          curPilot.fleets?.ally
        ) ?? [];
      const reversed = [...order].reverse();
      for (const fleetId of reversed) {
        if (drop <= 0) break;
        const f = curPilot.fleets?.ally.find((x) => x.id === fleetId);
        if (
          !f ||
          f.status !== 'escort' ||
          f.flagshipChangeUntil !== undefined
        ) {
          continue;
        }
        const res = leaveEscort(
          curPilot,
          fleetId,
          capitalId,
          'reserve',
          currentDay,
          effectiveAdminCfg
        );
        if (res.ok) {
          curPilot = res.pilot;
          leftIds.push(fleetId);
          drop -= 1;
        }
      }
    }
  }

  return {
    ok: true,
    pilot: curPilot,
    targetCount,
    joinedIds,
    leftIds,
  };
}

export interface DispatchCommanderFleetItemResult {
  fleetId: string;
  ok: boolean;
  reason?: string;
  fleet?: Fleet;
  queuedBaseId?: string;
  queuedBaseName?: string;
  blockedBy?: string;
}

export interface DispatchCommanderFleetsResult {
  ok: boolean;
  pilot: PilotAccount;
  results: DispatchCommanderFleetItemResult[];
}

/**
 * CMDR-1b ITEM 3: Dispatches one or more commander fleets to `targetSectorId` with `role`.
 * Uses `leaveEscort` for `'escort'` fleets and `orderMove` for others; returns per-fleet results.
 */
export function dispatchCommanderFleets(
  pilot: PilotAccount,
  fleetIds: readonly string[],
  targetSectorId: string,
  role: FleetRole,
  currentDay?: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: FleetOrderOptions
): DispatchCommanderFleetsResult {
  const fleetsCfg = sanitizeFleetsConfig(
    adminConfig?.fleets ?? opts?.adminConfig?.fleets
  );
  let curPilot = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(opts?.adminConfig ?? {}),
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const results: DispatchCommanderFleetItemResult[] = [];

  for (const fleetId of fleetIds) {
    const fleet =
      curPilot.fleets?.ally.find((f) => f.id === fleetId) ??
      curPilot.fleets?.enemy.find((f) => f.id === fleetId) ??
      null;
    if (!fleet) {
      results.push({ fleetId, ok: false, reason: 'not_found' });
      continue;
    }
    if (fleet.faction !== 'ally' || !isCommanderFleet(fleet)) {
      results.push({ fleetId, ok: false, reason: 'wrong_kind' });
      continue;
    }

    const res =
      fleet.status === 'escort'
        ? leaveEscort(
            curPilot,
            fleetId,
            targetSectorId,
            role,
            currentDay,
            effectiveAdminCfg,
            opts
          )
        : orderMove(
            curPilot,
            fleetId,
            targetSectorId,
            role,
            currentDay,
            fleetsCfg,
            {
              ...opts,
              adminConfig: effectiveAdminCfg,
            }
          );

    if (res.ok || res.reason === 'queued') {
      curPilot = res.pilot;
    }
    results.push({
      fleetId,
      ok: res.ok,
      ...(res.reason ? { reason: res.reason } : {}),
      ...(res.fleet ? { fleet: res.fleet } : {}),
      ...(res.queuedBaseId
        ? {
            queuedBaseId: res.queuedBaseId,
            queuedBaseName: res.queuedBaseName,
          }
        : {}),
      ...(res.blockedBy ? { blockedBy: res.blockedBy } : {}),
    });
  }

  return {
    ok: results.length > 0 && results.every((r) => r.ok),
    pilot: curPilot,
    results,
  };
}

export type CommanderFleetGroup =
  | 'escort'
  | 'joining'
  | 'waiting'
  | 'moving'
  | 'blocked'
  | 'posted';

export interface CommanderFleetViewRow {
  id: string;
  name: string;
  admiral: string | null;
  flagship: string;
  flagshipName: string;
  ready: number;
  total: number;
  maxGear: number;
  group: CommanderFleetGroup;
  orderIndex: number | null;
  locationId: string;
  targetId: string | null;
  daysLeft: number | null;
  role: FleetRole;
  status: FleetStatus;
  /** CMDR-1e: Effective priority (1..10, 1 = highest). */
  priority: number;
  /** CMDR-1e: Human-readable summary of queued pendingOrder, or null. */
  pendingText: string | null;
  /** CMDR-1e: Blocking non-allied base id when blocked on an openRoad order, or null. */
  blockedBy: string | null;
}

export interface CommanderFleetsView {
  total: number;
  maxFleets: number;
  escortCount: number;
  joiningCount: number;
  waitingCount: number;
  movingCount: number;
  blockedCount: number;
  postedCount: number;
  pool: CommanderPoolView;
  debt: number;
  speedMult: number;
  rows: CommanderFleetViewRow[];
}

function classifyCommanderFleetGroup(fleet: Fleet): CommanderFleetGroup {
  if (
    fleet.status === 'escort' ||
    (fleet.status === 'in_battle' && fleet.preBattleStatus === 'escort')
  ) {
    return 'escort';
  }
  if (fleet.status === 'joining') return 'joining';
  if (fleet.currentOrder?.kind === 'openRoad' && Boolean(fleet.blockedBy)) {
    return 'blocked';
  }
  if (fleet.status === 'moving') return 'moving';
  if (
    fleet.status === 'capital' ||
    (fleet.status === 'in_battle' && fleet.preBattleStatus === 'capital')
  ) {
    return 'waiting';
  }
  return 'posted';
}

function formatCommanderPendingOrderText(
  fleet: Fleet,
  lang: Language
): string | null {
  const pending = fleet.pendingOrder;
  if (!pending) return null;
  const targetName = pending.targetId
    ? getFleetSectorDisplayName(pending.targetId, lang)
    : '';
  if (pending.action === 'joinEscort') {
    return lang === 'en'
      ? `Queued: Join escort (P${pending.priority})`
      : `Chờ: Gia nhập hộ vệ (ưu tiên ${pending.priority})`;
  }
  if (pending.action === 'recall') {
    return lang === 'en'
      ? `Queued: Return to capital (P${pending.priority})`
      : `Chờ: Về thủ đô (ưu tiên ${pending.priority})`;
  }
  return lang === 'en'
    ? `Queued: Move to ${targetName || 'target'} (P${pending.priority})`
    : `Chờ: Đi ${targetName || 'mục tiêu'} (ưu tiên ${pending.priority})`;
}

const GROUP_SORT_RANK: Record<CommanderFleetGroup, number> = {
  escort: 0,
  joining: 1,
  waiting: 2,
  moving: 3,
  blocked: 4,
  posted: 5,
};

/**
 * CMDR-1b ITEM 5 / CMDR-1e ITEM 6: Complete read-model view for commander fleets UI.
 */
export function getCommanderFleetsView(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null,
  lang: Language = 'vi'
): CommanderFleetsView {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const allyFleets = synced.fleets?.ally ?? [];
  const cmdrFleets = getCommanderFleets(allyFleets);
  const today = Math.max(0, Math.floor(synced.worldClock?.worldDay ?? 0));
  const escortOrder =
    sanitizeCmdrEscortOrder(synced.cmdrEscortOrder ?? [], allyFleets) ?? [];
  const orderMap = new Map<string, number>();
  escortOrder.forEach((id, idx) => orderMap.set(id, idx));

  let escortCount = 0;
  let joiningCount = 0;
  let waitingCount = 0;
  let movingCount = 0;
  let blockedCount = 0;
  let postedCount = 0;

  const rowsWithListIdx = cmdrFleets.map((fleet, listIdx) => {
    const group = classifyCommanderFleetGroup(fleet);
    if (group === 'escort') escortCount += 1;
    else if (group === 'joining') joiningCount += 1;
    else if (group === 'waiting') waitingCount += 1;
    else if (group === 'moving') movingCount += 1;
    else if (group === 'blocked') blockedCount += 1;
    else postedCount += 1;

    const readiness = getGroupReadiness(fleet.pool, { currentDay: today });
    const fs = getFlagshipConfig(fleet.flagship, fleetsCfg);
    const flagshipName = lang === 'en' ? fs.nameEn ?? fs.nameVi : fs.nameVi;
    const daysLeft =
      (fleet.status === 'moving' || fleet.status === 'joining') &&
      fleet.etaDay !== undefined
        ? Math.max(0, fleet.etaDay - today)
        : null;
    const effPrio = getEffectiveCommanderFleetPriority(
      synced,
      fleet,
      effectiveAdminCfg
    );

    const row: CommanderFleetViewRow = {
      id: fleet.id,
      name: fleet.name,
      admiral: fleet.admiralId,
      flagship: fleet.flagship,
      flagshipName,
      ready: readiness.ready,
      total: readiness.total,
      maxGear: getFleetGearCap(fleet, fleetsCfg),
      group,
      orderIndex: group === 'escort' ? (orderMap.get(fleet.id) ?? null) : null,
      locationId: fleet.locationId,
      targetId: fleet.targetId ?? null,
      daysLeft,
      role: fleet.role,
      status: fleet.status,
      priority: effPrio.priority,
      pendingText: formatCommanderPendingOrderText(fleet, lang),
      blockedBy: fleet.blockedBy ?? null,
    };
    return { row, listIdx };
  });

  rowsWithListIdx.sort((a, b) => {
    const rankDiff = GROUP_SORT_RANK[a.row.group] - GROUP_SORT_RANK[b.row.group];
    if (rankDiff !== 0) return rankDiff;
    if (a.row.group === 'escort' && b.row.group === 'escort') {
      const ia = a.row.orderIndex ?? Number.MAX_SAFE_INTEGER;
      const ib = b.row.orderIndex ?? Number.MAX_SAFE_INTEGER;
      if (ia !== ib) return ia - ib;
    }
    return a.listIdx - b.listIdx;
  });

  return {
    total: cmdrFleets.filter((f) => !f.detachedFrom).length,
    maxFleets: getCommanderMaxFleets(synced, fleetsCfg),
    escortCount,
    joiningCount,
    waitingCount,
    movingCount,
    blockedCount,
    postedCount,
    pool: getCommanderPoolView(synced, fleetsCfg),
    debt: Math.max(0, Math.round(synced.commanderDebt ?? 0)),
    speedMult: sanitizeFleetSpeedMultConfig(fleetsCfg.speedMult).commander,
    rows: rowsWithListIdx.map((x) => x.row),
  };
}

export interface DispatchPreviewRow {
  fleetId: string;
  ok: boolean;
  days: number | null;
  fromSectorId: string | null;
  reason?: string;
}

/**
 * CMDR-1b ITEM 5: Previews travel days per fleet when dispatching `fleetIds` to `targetSectorId`.
 * Escort fleets start from `getCommanderPosition(pilot)` and enforce `escortMin`.
 */
export function getDispatchPreview(
  pilot: PilotAccount,
  fleetIds: readonly string[],
  targetSectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): DispatchPreviewRow[] {
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  const synced = syncCapitalFleetPoolForCapGrowth(pilot, fleetsCfg);
  const effectiveAdminCfg: Partial<AdminConfig> = {
    ...(adminConfig ?? {}),
    fleets: fleetsCfg,
  };
  const allyFleets = synced.fleets?.ally ?? [];
  const cmdrFleets = getCommanderFleets(allyFleets);
  const minRequired = Math.min(cmdrCfg.escortMin, cmdrFleets.length);
  let escortOrJoiningRemaining = cmdrFleets.filter(
    (f) =>
      f.status === 'escort' ||
      f.status === 'joining' ||
      (f.status === 'in_battle' && f.preBattleStatus === 'escort')
  ).length;
  const commanderPos = getCommanderPosition(synced, effectiveAdminCfg);

  return fleetIds.map((fleetId) => {
    const fleet =
      allyFleets.find((f) => f.id === fleetId) ??
      synced.fleets?.enemy.find((f) => f.id === fleetId) ??
      null;
    if (!fleet) {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId: null,
        reason: 'not_found',
      };
    }
    if (fleet.faction !== 'ally' || !isCommanderFleet(fleet)) {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId: fleet.locationId || null,
        reason: 'wrong_kind',
      };
    }
    if (fleet.status === 'joining') {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId: fleet.locationId || null,
        reason: 'joining',
      };
    }
    if (fleet.status === 'moving') {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId: fleet.locationId || null,
        reason: 'already_moving',
      };
    }
    if (fleet.status === 'in_battle') {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId: fleet.locationId || null,
        reason: 'in_battle',
      };
    }
    if (fleet.flagshipChangeUntil !== undefined) {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId: fleet.locationId || null,
        reason: 'changing_flagship',
      };
    }

    const isEscort = fleet.status === 'escort';
    const fromSectorId = isEscort ? commanderPos : fleet.locationId;
    if (!fromSectorId) {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId: null,
        reason: 'unreachable',
      };
    }

    const route = computeRoute(
      synced,
      'ally',
      fromSectorId,
      targetSectorId,
      fleet,
      effectiveAdminCfg
    );
    if (!route) {
      return {
        fleetId,
        ok: false,
        days: null,
        fromSectorId,
        reason: 'unreachable',
      };
    }

    if (isEscort) {
      if (escortOrJoiningRemaining - 1 < minRequired) {
        return {
          fleetId,
          ok: false,
          days: route.totalDays,
          fromSectorId,
          reason: 'escort_min',
        };
      }
      escortOrJoiningRemaining -= 1;
    }

    return {
      fleetId,
      ok: true,
      days: route.totalDays,
      fromSectorId,
    };
  });
}
