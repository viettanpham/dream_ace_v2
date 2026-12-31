import { BALANCE_CONFIG, getMaxLevel } from '../data/balance';
import { getMapNodes, getSectorById } from '../data/maps';
import type {
  AdminConfig,
  AutoMissionFleetGroup,
  AutoMissionKind,
  BaseRuntimeState,
  CombatUnit,
  CommanderBaseHelpMode,
  CommanderGearLoan,
  CommanderLoanPurpose,
  Fleet,
  FleetFaction,
  FleetLogEntry,
  FleetSupportConfig,
  ForceCommitColumnId,
  GearUnit,
  NationInboxItem,
  PilotAccount,
} from '../types/game';
import {
  getFleetRecoveryAdmiralMods,
  resolveAdmiralById,
  sanitizeAdmiralsConfig,
} from './admirals';
import type {
  AutoClashCommanderRewardInput,
  AutoClashCommanderRewardResult,
  AutoClashFleetEntry,
  AutoClashFleetSidePlan,
  FleetSupportClashProvider,
} from './baseClashes';
import { sanitizeBaseLifeConfig } from './baseLifeConfig';
import { calculateBattleRewards } from './combatRewards';
import {
  appendFleetLog,
  computeFleetTravelHops,
  DEFAULT_FLEET_MISSION_PCT,
  getCapitalSectorIdForFaction,
  getCommanderPickOptions,
  getCommanderPosition,
  getEligibleFleetsForSector,
  getEscortFleetsForBattle,
  getFlagshipConfig,
  getFleetSectorDisplayName,
  isCommanderFleet,
  isFleetWaitingInGatheringTaskForce,
  isStandingCommanderLoan,
  orderMove,
  repairOrphanAutoHelpBases,
  resolveFleetTaskForceMeta,
  sanitizeCommanderBaseHelpMode,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetBattleType,
  sanitizeFleetsConfig,
  sanitizeFleetSupportConfig,
  splitCommanderRewardsByWeight,
  type CommanderPickOptions,
} from './fleets';
export { getCommanderPickOptions, type CommanderPickOptions };
import {
  getEffectiveForceCommitPct,
  sanitizeForceCommitConfig,
} from './forceCommit';
import { getSectorFaction, neighbours } from './frontline';
import {
  computeEffectiveGearRepairDays,
  computeEffectivePilotRestDays,
  recordDestroyedInPool,
  sanitizeGearRecoveryConfig,
} from './gearRecovery';
import { getSupportRepairTimePct } from './nationBuffs';
import {
  createInboxItem,
  registerInboxKindHandler,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
} from './nationInbox';
import {
  createTaskForce,
  hasTaskForceAssignedToSector,
} from './taskForces';
import { computeRoute } from './travel';

// ---------------------------------------------------------------------------
// CMDR-1d ITEM 1 — Posted fleet support in automatic raids & frontier clashes
// ---------------------------------------------------------------------------

export type { AutoClashFleetEntry, AutoClashFleetSidePlan };

export const EMPTY_AUTO_CLASH_FLEET_PLAN: AutoClashFleetSidePlan = {
  entries: [],
  totalGearSent: 0,
  nationalGearSent: 0,
  cmdrGearSent: 0,
  totalPower: 0,
};

/**
 * Computes posted fleet contribution (`status === 'at_base' | 'capital'`, `ready > 0`)
 * for one side of an automatic raid or frontier skirmish.
 * - Escort, joining, moving and in_battle fleets NEVER count.
 * - National fleets of both factions count; commander fleets exist only on ally side
 *   and count only when `fleets.commander.switchOn` is true.
 */
export function planAutoClashFleetSupport(
  pilot: PilotAccount,
  faction: FleetFaction,
  sectorId: string,
  column: 'defend' | 'assault',
  adminConfig?: Partial<AdminConfig> | null
): AutoClashFleetSidePlan {
  if (!pilot.fleets || !sectorId) return EMPTY_AUTO_CLASH_FLEET_PLAN;
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!fleetsCfg.switchOn) return EMPTY_AUTO_CLASH_FLEET_PLAN;
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);

  const eligible = getEligibleFleetsForSector(pilot, faction, sectorId, fleetsCfg);
  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const includedIds = new Set<string>();

  const entries: AutoClashFleetEntry[] = [];
  let totalGearSent = 0;
  let nationalGearSent = 0;
  let cmdrGearSent = 0;
  let totalPower = 0;

  const findActiveDefendLoanCap = (fleetId: string): { hasLoan: boolean; cap: number | null } => {
    const loans = pilot.cmdrLoans;
    if (!Array.isArray(loans) || loans.length === 0) {
      return { hasLoan: false, cap: null };
    }
    let hasLoan = false;
    let totalCap: number | null = 0;
    for (const loan of loans) {
      if (loan.fleetId !== fleetId || loan.sectorId !== sectorId) continue;
      if (loan.purpose !== 'defend' && loan.purpose !== 'all') continue;
      if (loan.untilDay !== null && currentDay > loan.untilDay) continue;
      hasLoan = true;
      if (loan.gearMax === null) {
        totalCap = null;
      } else if (totalCap !== null) {
        totalCap += Math.max(0, Math.floor(loan.gearMax));
      }
    }
    return { hasLoan, cap: hasLoan ? totalCap : null };
  };

  for (const fleet of eligible) {
    const isCmdr = isCommanderFleet(fleet);
    if (isCmdr && !cmdrCfg.switchOn) continue;

    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    if (ready <= 0) continue;

    const rawPct =
      fleet.missionPct?.[column] ?? DEFAULT_FLEET_MISSION_PCT[column];
    const pct = Math.max(0, Math.min(100, Number(rawPct) || 0));
    if (pct <= 0) continue;

    let sent = Math.min(ready, Math.ceil((ready * pct) / 100));
    if (isCmdr && faction === 'ally' && column === 'defend') {
      const loanInfo = findActiveDefendLoanCap(fleet.id);
      if (loanInfo.hasLoan && loanInfo.cap !== null) {
        sent = Math.min(ready, loanInfo.cap);
      }
    }
    if (sent <= 0) continue;

    const perGear = isCmdr
      ? supportCfg.commanderPowerPerGear
      : supportCfg.powerPerGear;
    const power = sent * perGear;

    includedIds.add(fleet.id);
    entries.push({
      fleetId: fleet.id,
      fleetName: fleet.name,
      faction,
      kind: isCmdr ? 'commander' : 'national',
      sent,
      power,
    });
    totalGearSent += sent;
    if (isCmdr) cmdrGearSent += sent;
    else nationalGearSent += sent;
    totalPower += power;
  }

  // CMDR-1d2: Escort fleets with an active 'defend'/'all' loan fight at this raided base
  // ONLY when the chỉ huy is currently positioned at sectorId.
  if (
    faction === 'ally' &&
    column === 'defend' &&
    cmdrCfg.switchOn &&
    Array.isArray(pilot.cmdrLoans) &&
    pilot.cmdrLoans.length > 0 &&
    getCommanderPosition(pilot, adminConfig) === sectorId
  ) {
    const escorts = getEscortFleetsForBattle(pilot);
    for (const fleet of escorts) {
      if (includedIds.has(fleet.id)) continue;
      if (fleet.status !== 'escort') continue;
      const ready = Math.max(0, Math.floor(fleet.pool.ready));
      if (ready <= 0) continue;
      const loanInfo = findActiveDefendLoanCap(fleet.id);
      if (!loanInfo.hasLoan) continue;
      const sent =
        loanInfo.cap === null ? ready : Math.min(ready, loanInfo.cap);
      if (sent <= 0) continue;
      const power = sent * supportCfg.commanderPowerPerGear;
      includedIds.add(fleet.id);
      entries.push({
        fleetId: fleet.id,
        fleetName: fleet.name,
        faction: 'ally',
        kind: 'commander',
        sent,
        power,
      });
      totalGearSent += sent;
      cmdrGearSent += sent;
      totalPower += power;
    }
  }

  if (entries.length === 0) return EMPTY_AUTO_CLASH_FLEET_PLAN;
  return {
    entries,
    totalGearSent,
    nationalGearSent,
    cmdrGearSent,
    totalPower,
  };
}

/**
 * Applies post-fight repair & rest losses (`lossWinPct` / `lossLosePct` of GEAR sent)
 * to fleets that participated in an automatic raid or frontier skirmish, and appends
 * a `fleetLog` entry per participating fleet. Never permanently destroys GEAR.
 */
export function applyAutoClashFleetLosses(
  pilot: PilotAccount,
  plan: AutoClashFleetSidePlan,
  sideWon: boolean,
  fightKind: 'raid' | 'skirmish',
  sectorId: string,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; damagedByFleetId: Record<string, number> } {
  if (!pilot.fleets || plan.entries.length === 0) {
    return { pilot, damagedByFleetId: {} };
  }
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const recoveryCfg = sanitizeGearRecoveryConfig(adminConfig?.gearRecovery);
  const safeDay = Math.max(0, Math.floor(currentDay));
  const lossPct = sideWon ? supportCfg.lossWinPct : supportCfg.lossLosePct;

  const entryById = new Map<string, AutoClashFleetEntry>();
  for (const e of plan.entries) {
    entryById.set(e.fleetId, e);
  }

  const damagedByFleetId: Record<string, number> = {};
  const logs: FleetLogEntry[] = [];
  const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
  const baseEn = getFleetSectorDisplayName(sectorId, 'en');
  let changed = false;

  const updateList = (faction: FleetFaction, list: Fleet[]): Fleet[] => {
    const nationFaction: 'allied' | 'hostile' =
      faction === 'ally' ? 'allied' : 'hostile';
    const nationRepairPct = getSupportRepairTimePct(
      pilot,
      nationFaction,
      adminConfig?.nationBuffs
    );
    return list.map((fleet) => {
      const entry = entryById.get(fleet.id);
      if (!entry || entry.faction !== faction) return fleet;

      const wantLoss =
        lossPct > 0
          ? Math.min(entry.sent, Math.round((entry.sent * lossPct) / 100))
          : 0;
      let nextPool = fleet.pool;
      let affected = 0;

      if (wantLoss > 0 && recoveryCfg.switchOn) {
        const fs = getFlagshipConfig(fleet.flagship, fleetsCfg);
        const admRecovery = getFleetRecoveryAdmiralMods(
          pilot,
          fleet,
          adminConfig?.admirals
        );
        const effRepairDays = computeEffectiveGearRepairDays(
          recoveryCfg.repairDays,
          0,
          fs.repairSpeedPct + admRecovery.gearRepairSpeedPct,
          nationRepairPct,
          adminConfig?.nationBuffs
        );
        const effRestDays = computeEffectivePilotRestDays(
          recoveryCfg.pilotRestDays,
          admRecovery.pilotRestPct,
          adminConfig?.nationBuffs
        );
        const rec = recordDestroyedInPool(
          nextPool,
          wantLoss,
          safeDay + effRepairDays,
          safeDay + effRestDays
        );
        if (rec.affected > 0) {
          nextPool = rec.pool;
          affected = rec.affected;
          damagedByFleetId[fleet.id] = affected;
        }
      }

      logs.push({
        day: safeDay,
        faction,
        fleetId: fleet.id,
        kind: 'battle',
        params: {
          logPhase: 'losses',
          fleetName: fleet.name,
          sectorId,
          baseNameVi: baseVi,
          baseNameEn: baseEn,
          fightKind,
          sent: entry.sent,
          losses: affected,
          won: sideWon,
        },
        textVi: `${fleet.name} tham chiến tại ${baseVi} (${entry.sent} GEAR, tổn thất ${affected} GEAR)`,
        textEn: `${fleet.name} fought at ${baseEn} (${entry.sent} GEAR, ${affected} GEAR damaged)`,
      });
      changed = true;
      return nextPool === fleet.pool ? fleet : { ...fleet, pool: nextPool };
    });
  };

  const nextAlly = updateList('ally', pilot.fleets.ally);
  const nextEnemy = updateList('enemy', pilot.fleets.enemy);
  if (!changed && logs.length === 0) {
    return { pilot, damagedByFleetId };
  }

  return {
    pilot: {
      ...pilot,
      fleets: {
        ...pilot.fleets,
        ally: nextAlly,
        enemy: nextEnemy,
      },
      fleetLog: appendFleetLog(pilot.fleetLog, logs, fleetsCfg.fleetLogSize),
    },
    damagedByFleetId,
  };
}

export const FLEET_SUPPORT_CLASH_PROVIDER: FleetSupportClashProvider = {
  planSide: planAutoClashFleetSupport,
  applyLosses: applyAutoClashFleetLosses,
  payCommanderReward: payAutoClashCommanderReward,
  onRaidResolved: (pilot, sectorId, raidDeadlineDay, currentDay) =>
    pruneCompletedCommanderLoans(
      pilot,
      `raid:${sectorId}:${raidDeadlineDay}`,
      currentDay
    ),
  checkHelpRequests: (pilot, currentDay, adminConfig) =>
    checkCommanderHelpRequestsForDay(pilot, currentDay, adminConfig).pilot,
};

// ---------------------------------------------------------------------------
// CMDR-1d / CMDR-1d2 — Commander GEAR loans, allocation views & auto-mission help
// ---------------------------------------------------------------------------

export interface CommanderLendableOffer {
  fleetId: string;
  count: number;
  source: 'posted' | 'escort';
}

export interface CommanderLendableOptions {
  sourceId?: string;
  currentDay?: number;
}

export type CommanderLendableProvider = (
  pilot: PilotAccount,
  sectorId: string,
  purpose: AutoMissionKind,
  need: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: CommanderLendableOptions
) => CommanderLendableOffer[];

export function loanMatchesPurpose(
  loanPurpose: CommanderLoanPurpose,
  targetPurpose: CommanderLoanPurpose
): boolean {
  return loanPurpose === 'all' || loanPurpose === targetPurpose;
}

export function isCommanderLoanActiveOnDay(
  loan: CommanderGearLoan,
  currentDay: number
): boolean {
  if (loan.untilDay === null || loan.untilDay === undefined) return true;
  return Math.max(0, Math.floor(currentDay)) <= Math.max(0, Math.floor(loan.untilDay));
}

/**
 * Counts commander GEAR currently flying in active `pilot.autoRuns` for a given loan.
 */
export function getFlyingGearForLoan(
  pilot: Pick<PilotAccount, 'autoRuns'>,
  loan: CommanderGearLoan
): number {
  const runs = pilot.autoRuns;
  if (!Array.isArray(runs) || runs.length === 0) return 0;
  let flying = 0;
  for (const run of runs) {
    if (run.sectorId !== loan.sectorId) continue;
    if (!loanMatchesPurpose(loan.purpose, run.kind)) continue;
    if (loan.missionRef && run.sourceId && run.sourceId !== loan.missionRef) {
      continue;
    }
    if (!Array.isArray(run.fleetGroups)) continue;
    for (const fg of run.fleetGroups) {
      if (fg.fleetId === loan.fleetId && fg.kind === 'commander') {
        flying += Math.max(0, Math.floor(fg.count));
      }
    }
  }
  return flying;
}

/**
 * Checks whether a commander fleet can currently fulfill `loan` at `loan.sectorId`:
 * - Posted (`at_base` / `capital`) at `loan.sectorId` -> `'posted'`
 * - Escort (`escort`) ONLY when `getCommanderPosition(pilot) === loan.sectorId` -> `'escort'`
 *   (pauses automatically while the chỉ huy is at another base!)
 */
export function resolveCommanderLoanSource(
  pilot: PilotAccount,
  fleet: Fleet,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): 'posted' | 'escort' | null {
  if (!isCommanderFleet(fleet)) return null;
  if (fleet.status === 'escort') {
    const pos = getCommanderPosition(pilot, adminConfig);
    return pos === sectorId ? 'escort' : null;
  }
  if (
    (fleet.status === 'at_base' || fleet.status === 'capital') &&
    fleet.locationId === sectorId
  ) {
    return 'posted';
  }
  return null;
}

/**
 * CMDR-1d2 ITEM 1: Returns commander fleet offers backed ONLY by explicit active
 * loans in `pilot.cmdrLoans`. Commander fleets never join a base mission without
 * approval, a loan, or a one-time pick.
 * Each loan lends at most `min(need, gearMax - alreadyFlyingForLoan, ready)`.
 */
export function getCommanderLendable(
  pilot: PilotAccount,
  sectorId: string,
  purpose: AutoMissionKind,
  need: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: CommanderLendableOptions
): CommanderLendableOffer[] {
  const safeNeed = Math.max(0, Math.floor(need));
  if (safeNeed <= 0 || !pilot.fleets) return [];
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!fleetsCfg.switchOn) return [];
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!cmdrCfg.switchOn) return [];

  const loans = pilot.cmdrLoans;
  if (!Array.isArray(loans) || loans.length === 0) return [];

  const currentDay = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const fleetById = new Map<string, Fleet>();
  for (const f of pilot.fleets.ally) {
    if (isCommanderFleet(f)) fleetById.set(f.id, f);
  }

  let remainingNeed = safeNeed;
  const allocatedByFleet = new Map<string, number>();
  const offers: CommanderLendableOffer[] = [];

  for (const loan of loans) {
    if (remainingNeed <= 0) break;
    if (loan.sectorId !== sectorId) continue;
    if (!loanMatchesPurpose(loan.purpose, purpose)) continue;
    if (!isCommanderLoanActiveOnDay(loan, currentDay)) continue;
    if (loan.missionRef && opts?.sourceId && loan.missionRef !== opts.sourceId) {
      continue;
    }

    const fleet = fleetById.get(loan.fleetId);
    if (!fleet) continue;
    const source = resolveCommanderLoanSource(pilot, fleet, sectorId, adminConfig);
    if (!source) continue;

    const alreadyAllocated = allocatedByFleet.get(fleet.id) ?? 0;
    const ready = Math.max(0, Math.floor(fleet.pool.ready) - alreadyAllocated);
    if (ready <= 0) continue;

    let loanAllowed: number;
    if (loan.gearMax === null) {
      loanAllowed = ready;
    } else {
      const flying = getFlyingGearForLoan(pilot, loan);
      loanAllowed = Math.max(0, Math.floor(loan.gearMax) - flying);
    }

    const offerCount = Math.min(remainingNeed, loanAllowed, ready);
    if (offerCount <= 0) continue;

    remainingNeed -= offerCount;
    allocatedByFleet.set(fleet.id, alreadyAllocated + offerCount);
    const existing = offers.find((o) => o.fleetId === fleet.id);
    if (existing) {
      existing.count += offerCount;
    } else {
      offers.push({ fleetId: fleet.id, count: offerCount, source });
    }
  }

  return offers;
}

/**
 * Resolves the effective per-mission lending cap for a fleet, or `null` for no limit.
 * Applies the strictest non-null cap across fleet, base, and global `fleets.support.helpMaxGear`.
 */
export function resolveFleetHelpMaxGear(
  fleet: Pick<Fleet, 'helpMaxGear'>,
  baseState: Pick<BaseRuntimeState, 'helpMaxGear'> | null | undefined,
  supportCfg: Pick<FleetSupportConfig, 'helpMaxGear'>
): number | null {
  const candidates = [
    fleet.helpMaxGear,
    baseState?.helpMaxGear,
    supportCfg.helpMaxGear,
  ].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
  );
  if (candidates.length === 0) return null;
  return Math.max(0, Math.floor(Math.min(...candidates)));
}

/**
 * Counts how many helper GEAR are currently available to back up a base's auto mission
 * at `sectorId` (national posted fleets + optional commander lendable offers).
 * Pure read-only query (zero RNG calls).
 */
export function getTotalAvailableHelperGear(
  pilot: PilotAccount,
  sectorId: string,
  faction: 'allied' | 'hostile',
  purpose: AutoMissionKind,
  adminConfig?: Partial<AdminConfig> | null,
  commanderLendableFn: CommanderLendableProvider = getCommanderLendable,
  opts?: CommanderLendableOptions & { skipCommanderLoans?: boolean }
): number {
  if (!pilot.fleets) return 0;
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!fleetsCfg.switchOn) return 0;
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const fleetFaction: FleetFaction = faction === 'allied' ? 'ally' : 'enemy';
  const bs = pilot.baseStates?.[sectorId];

  const eligible = getEligibleFleetsForSector(
    pilot,
    fleetFaction,
    sectorId,
    fleetsCfg
  );

  let total = 0;
  for (const fleet of eligible) {
    if (isCommanderFleet(fleet)) continue;
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    if (ready <= 0) continue;
    const cap = resolveFleetHelpMaxGear(fleet, bs, supportCfg);
    total += cap === null ? ready : Math.min(ready, cap);
  }

  if (faction === 'allied' && !opts?.skipCommanderLoans) {
    const offers = commanderLendableFn(
      pilot,
      sectorId,
      purpose,
      Number.MAX_SAFE_INTEGER,
      adminConfig,
      opts
    );
    for (const offer of offers) {
      if (offer && offer.count > 0) {
        total += Math.floor(offer.count);
      }
    }
  }

  return total;
}

export interface LendAutoMissionFleetsResult {
  pilot: PilotAccount;
  fleetGroups: AutoMissionFleetGroup[];
  lentTotal: number;
  nationalLent: number;
  cmdrLent: number;
}

/**
 * Reserves helper fleet GEAR for an automatic base mission in strict priority order:
 * 1) National fleets posted at `sectorId` (`at_base` / `capital`, ready > 0) — nation
 *    decides by itself (no inbox item, no question, only a `fleetLog` line).
 * 2) Commander fleets & escort (via `getCommanderLendable` backed by explicit `pilot.cmdrLoans`).
 */
export function lendFleetsForAutoMission(
  pilot: PilotAccount,
  sectorId: string,
  faction: 'allied' | 'hostile',
  purpose: AutoMissionKind,
  need: number,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  commanderLendableFn: CommanderLendableProvider = getCommanderLendable,
  opts?: { sourceId?: string; skipCommanderLoans?: boolean }
): LendAutoMissionFleetsResult {
  const safeNeed = Math.max(0, Math.floor(need));
  if (safeNeed <= 0 || !pilot.fleets) {
    return { pilot, fleetGroups: [], lentTotal: 0, nationalLent: 0, cmdrLent: 0 };
  }
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!fleetsCfg.switchOn) {
    return { pilot, fleetGroups: [], lentTotal: 0, nationalLent: 0, cmdrLent: 0 };
  }
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const fleetFaction: FleetFaction = faction === 'allied' ? 'ally' : 'enemy';
  const bs = pilot.baseStates?.[sectorId];
  const safeDay = Math.max(0, Math.floor(currentDay));

  const eligible = getEligibleFleetsForSector(
    pilot,
    fleetFaction,
    sectorId,
    fleetsCfg
  );

  let remainingNeed = safeNeed;
  const takenByFleetId = new Map<string, { count: number; kind: 'national' | 'commander' }>();
  const fleetGroups: AutoMissionFleetGroup[] = [];
  const logs: FleetLogEntry[] = [];
  const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
  const baseEn = getFleetSectorDisplayName(sectorId, 'en');
  let nationalLent = 0;
  let cmdrLent = 0;

  // Step 1: National fleets posted at sectorId
  for (const fleet of eligible) {
    if (remainingNeed <= 0) break;
    if (isCommanderFleet(fleet)) continue;
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    if (ready <= 0) continue;
    const cap = resolveFleetHelpMaxGear(fleet, bs, supportCfg);
    const maxCanLend = cap === null ? ready : Math.min(ready, cap);
    const take = Math.min(remainingNeed, maxCanLend);
    if (take <= 0) continue;

    remainingNeed -= take;
    nationalLent += take;
    takenByFleetId.set(fleet.id, { count: take, kind: 'national' });
    fleetGroups.push({ fleetId: fleet.id, count: take, kind: 'national' });
    logs.push({
      day: safeDay,
      faction: fleetFaction,
      fleetId: fleet.id,
      kind: 'battle',
      params: {
        logPhase: 'support',
        fleetName: fleet.name,
        sectorId,
        baseNameVi: baseVi,
        baseNameEn: baseEn,
        purpose,
        lent: take,
      },
      textVi: `${fleet.name} hỗ trợ nhiệm vụ tự động tại ${baseVi} (${take} GEAR)`,
      textEn: `${fleet.name} supported auto mission at ${baseEn} (${take} GEAR)`,
    });
  }

  // Step 2: Commander fleets / escort via active loans
  if (remainingNeed > 0 && faction === 'allied' && !opts?.skipCommanderLoans) {
    const offers = commanderLendableFn(
      pilot,
      sectorId,
      purpose,
      remainingNeed,
      adminConfig,
      { sourceId: opts?.sourceId, currentDay: safeDay }
    );
    for (const offer of offers) {
      if (remainingNeed <= 0) break;
      const fleet = pilot.fleets.ally.find((f) => f.id === offer.fleetId);
      if (!fleet || !isCommanderFleet(fleet)) continue;
      const ready = Math.max(0, Math.floor(fleet.pool.ready));
      const alreadyTaken = takenByFleetId.get(fleet.id)?.count ?? 0;
      const avail = Math.max(0, ready - alreadyTaken);
      if (avail <= 0) continue;
      const cap = resolveFleetHelpMaxGear(fleet, bs, supportCfg);
      const maxCanLend =
        cap === null ? avail : Math.min(avail, Math.max(0, cap - alreadyTaken));
      const take = Math.min(
        remainingNeed,
        maxCanLend,
        Math.max(0, Math.floor(offer.count))
      );
      if (take <= 0) continue;

      remainingNeed -= take;
      cmdrLent += take;
      takenByFleetId.set(fleet.id, {
        count: alreadyTaken + take,
        kind: 'commander',
      });
      const existing = fleetGroups.find((fg) => fg.fleetId === fleet.id);
      if (existing) existing.count += take;
      else fleetGroups.push({ fleetId: fleet.id, count: take, kind: 'commander' });
      logs.push({
        day: safeDay,
        faction: 'ally',
        fleetId: fleet.id,
        kind: 'battle',
        params: {
          logPhase: 'support',
          fleetName: fleet.name,
          sectorId,
          baseNameVi: baseVi,
          baseNameEn: baseEn,
          purpose,
          lent: take,
        },
        textVi: `${fleet.name} hỗ trợ nhiệm vụ tự động tại ${baseVi} (${take} GEAR)`,
        textEn: `${fleet.name} supported auto mission at ${baseEn} (${take} GEAR)`,
      });
    }
  }

  if (fleetGroups.length === 0) {
    return { pilot, fleetGroups: [], lentTotal: 0, nationalLent: 0, cmdrLent: 0 };
  }

  const reserveInList = (list: Fleet[]): Fleet[] =>
    list.map((fleet) => {
      const taken = takenByFleetId.get(fleet.id);
      if (!taken || taken.count <= 0) return fleet;
      return {
        ...fleet,
        pool: {
          ...fleet.pool,
          ready: Math.max(0, Math.floor(fleet.pool.ready) - taken.count),
        },
      };
    });

  const nextPilot: PilotAccount = {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: fleetFaction === 'ally' ? reserveInList(pilot.fleets.ally) : pilot.fleets.ally,
      enemy:
        fleetFaction === 'enemy' ? reserveInList(pilot.fleets.enemy) : pilot.fleets.enemy,
    },
    fleetLog: appendFleetLog(pilot.fleetLog, logs, fleetsCfg.fleetLogSize),
  };

  return {
    pilot: nextPilot,
    fleetGroups,
    lentTotal: nationalLent + cmdrLent,
    nationalLent,
    cmdrLent,
  };
}

/**
 * Releases reserved auto-mission fleet GEAR back into each fleet's `pool.ready`.
 */
export function returnAutoMissionFleetGear(
  pilot: PilotAccount,
  fleetGroups: readonly AutoMissionFleetGroup[] | undefined
): PilotAccount {
  if (!pilot.fleets || !fleetGroups || fleetGroups.length === 0) return pilot;
  const addByFleetId = new Map<string, number>();
  for (const fg of fleetGroups) {
    const c = Math.max(0, Math.floor(fg.count));
    if (c > 0 && fg.fleetId) {
      addByFleetId.set(fg.fleetId, (addByFleetId.get(fg.fleetId) ?? 0) + c);
    }
  }
  if (addByFleetId.size === 0) return pilot;

  let changed = false;
  const restoreList = (list: Fleet[]): Fleet[] =>
    list.map((fleet) => {
      const add = addByFleetId.get(fleet.id) ?? 0;
      if (add <= 0) return fleet;
      changed = true;
      return {
        ...fleet,
        pool: {
          ...fleet.pool,
          ready: Math.max(0, Math.floor(fleet.pool.ready)) + add,
        },
      };
    });

  const nextAlly = restoreList(pilot.fleets.ally);
  const nextEnemy = restoreList(pilot.fleets.enemy);
  if (!changed) return pilot;
  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
      enemy: nextEnemy,
    },
  };
}

/**
 * Splits `totalLosses` proportionally by force size across base groups and lent fleets.
 * Deterministic largest-remainder method (ties favor base first, then fleet order).
 */
export function splitAutoMissionLossesBySize(
  totalLosses: number,
  baseCount: number,
  fleetGroups: readonly AutoMissionFleetGroup[] | undefined
): { baseLosses: number; fleetLossesById: Record<string, number> } {
  const safeLosses = Math.max(0, Math.floor(totalLosses));
  const safeBase = Math.max(0, Math.floor(baseCount));
  const fgs = fleetGroups ?? [];
  if (safeLosses <= 0 || fgs.length === 0) {
    return { baseLosses: Math.min(safeLosses, safeBase), fleetLossesById: {} };
  }

  type Bucket = { id: string; size: number; exact: number; floor: number; frac: number; order: number };
  const buckets: Bucket[] = [];
  if (safeBase > 0) {
    buckets.push({ id: '__base__', size: safeBase, exact: 0, floor: 0, frac: 0, order: 0 });
  }
  fgs.forEach((fg, idx) => {
    const c = Math.max(0, Math.floor(fg.count));
    if (c > 0 && fg.fleetId) {
      buckets.push({ id: fg.fleetId, size: c, exact: 0, floor: 0, frac: 0, order: idx + 1 });
    }
  });

  const totalSent = buckets.reduce((acc, b) => acc + b.size, 0);
  if (totalSent <= 0) return { baseLosses: 0, fleetLossesById: {} };
  const cappedLosses = Math.min(safeLosses, totalSent);

  let assigned = 0;
  for (const b of buckets) {
    b.exact = (cappedLosses * b.size) / totalSent;
    b.floor = Math.min(b.size, Math.floor(b.exact));
    b.frac = b.exact - b.floor;
    assigned += b.floor;
  }

  let rem = cappedLosses - assigned;
  if (rem > 0) {
    const byFrac = [...buckets].sort((a, b) =>
      b.frac !== a.frac ? b.frac - a.frac : a.order - b.order
    );
    for (const b of byFrac) {
      if (rem <= 0) break;
      if (b.floor < b.size) {
        b.floor += 1;
        rem -= 1;
      }
    }
  }

  let baseLosses = 0;
  const fleetLossesById: Record<string, number> = {};
  for (const b of buckets) {
    if (b.id === '__base__') {
      baseLosses = b.floor;
    } else if (b.floor > 0) {
      fleetLossesById[b.id] = (fleetLossesById[b.id] ?? 0) + b.floor;
    }
  }
  return { baseLosses, fleetLossesById };
}

/**
 * Applies BR-11 repair & rest losses to fleets that lent GEAR to an automatic mission.
 */
export function applyAutoMissionFleetLosses(
  pilot: PilotAccount,
  fleetGroups: readonly AutoMissionFleetGroup[] | undefined,
  fleetLossesById: Record<string, number>,
  sectorId: string,
  finishDay: number,
  adminConfig?: Partial<AdminConfig> | null
): PilotAccount {
  if (!pilot.fleets || !fleetGroups || fleetGroups.length === 0) return pilot;
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const recoveryCfg = sanitizeGearRecoveryConfig(adminConfig?.gearRecovery);
  const safeDay = Math.max(0, Math.floor(finishDay));
  const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
  const baseEn = getFleetSectorDisplayName(sectorId, 'en');

  const involvedIds = new Set(fleetGroups.map((fg) => fg.fleetId));
  const logs: FleetLogEntry[] = [];
  let changed = false;

  const updateList = (faction: FleetFaction, list: Fleet[]): Fleet[] => {
    const nationFaction: 'allied' | 'hostile' =
      faction === 'ally' ? 'allied' : 'hostile';
    const nationRepairPct = getSupportRepairTimePct(
      pilot,
      nationFaction,
      adminConfig?.nationBuffs
    );
    return list.map((fleet) => {
      if (!involvedIds.has(fleet.id)) return fleet;
      const wantLoss = Math.max(0, Math.floor(fleetLossesById[fleet.id] ?? 0));
      let nextPool = fleet.pool;
      let affected = 0;

      if (wantLoss > 0 && recoveryCfg.switchOn) {
        const fs = getFlagshipConfig(fleet.flagship, fleetsCfg);
        const admRecovery = getFleetRecoveryAdmiralMods(
          pilot,
          fleet,
          adminConfig?.admirals
        );
        const effRepairDays = computeEffectiveGearRepairDays(
          recoveryCfg.repairDays,
          0,
          fs.repairSpeedPct + admRecovery.gearRepairSpeedPct,
          nationRepairPct,
          adminConfig?.nationBuffs
        );
        const effRestDays = computeEffectivePilotRestDays(
          recoveryCfg.pilotRestDays,
          admRecovery.pilotRestPct,
          adminConfig?.nationBuffs
        );
        const rec = recordDestroyedInPool(
          nextPool,
          wantLoss,
          safeDay + effRepairDays,
          safeDay + effRestDays
        );
        if (rec.affected > 0) {
          nextPool = rec.pool;
          affected = rec.affected;
          changed = true;
        }
      }

      if (affected > 0) {
        logs.push({
          day: safeDay,
          faction,
          fleetId: fleet.id,
          kind: 'battle',
          params: {
            logPhase: 'losses',
            fleetName: fleet.name,
            sectorId,
            baseNameVi: baseVi,
            baseNameEn: baseEn,
            losses: affected,
          },
          textVi: `${fleet.name} hoàn thành hỗ trợ tại ${baseVi} (tổn thất ${affected} GEAR)`,
          textEn: `${fleet.name} finished support at ${baseEn} (${affected} GEAR damaged)`,
        });
      }

      return nextPool === fleet.pool ? fleet : { ...fleet, pool: nextPool };
    });
  };

  const nextAlly = updateList('ally', pilot.fleets.ally);
  const nextEnemy = updateList('enemy', pilot.fleets.enemy);
  if (!changed && logs.length === 0) return pilot;

  return {
    ...pilot,
    fleets: {
      ...pilot.fleets,
      ally: nextAlly,
      enemy: nextEnemy,
    },
    ...(logs.length > 0
      ? { fleetLog: appendFleetLog(pilot.fleetLog, logs, fleetsCfg.fleetLogSize) }
      : {}),
  };
}

// ---------------------------------------------------------------------------
// CMDR-1d ITEM 4 — Commander fleet reward share (100% to chỉ huy's wallet)
// ---------------------------------------------------------------------------

export interface CommanderRewardShareAmounts {
  ratio: number;
  cmdrCr: number;
  restCr: number;
  cmdrWp: number;
  restWp: number;
  cmdrExp: number;
  restExp: number;
}

/**
 * Pure ratio calculation: `share = cmdrGearSent / totalGearSent` (0..1).
 * 100% of that share belongs to the chỉ huy's own wallet (no config, no percent).
 */
export function computeCommanderRewardShare(
  amounts: { cr?: number; wp?: number; exp?: number },
  cmdrGearSent: number,
  totalGearSent: number
): CommanderRewardShareAmounts {
  const safeCr = Math.max(0, Math.round(Number(amounts.cr) || 0));
  const safeWp = Math.max(0, Math.round(Number(amounts.wp) || 0));
  const safeExp = Math.max(0, Math.round(Number(amounts.exp) || 0));
  const safeCmdr = Math.max(0, Math.floor(Number(cmdrGearSent) || 0));
  const safeTotal = Math.max(0, Math.floor(Number(totalGearSent) || 0));
  if (safeCmdr <= 0 || safeTotal <= 0) {
    return {
      ratio: 0,
      cmdrCr: 0,
      restCr: safeCr,
      cmdrWp: 0,
      restWp: safeWp,
      cmdrExp: 0,
      restExp: safeExp,
    };
  }
  const ratio = Math.max(0, Math.min(1, safeCmdr / safeTotal));
  const cmdrCr = Math.min(safeCr, Math.round(safeCr * ratio));
  const cmdrWp = Math.min(safeWp, Math.round(safeWp * ratio));
  const cmdrExp = Math.min(safeExp, Math.round(safeExp * ratio));
  return {
    ratio,
    cmdrCr,
    restCr: safeCr - cmdrCr,
    cmdrWp,
    restWp: safeWp - cmdrWp,
    cmdrExp,
    restExp: safeExp - cmdrExp,
  };
}

export interface CommanderWalletRewardInput {
  cr?: number;
  wp?: number;
  exp?: number;
  cmdrGearSent: number;
  totalGearSent: number;
  fleetId?: string;
  fleetLabel?: string;
  sectorId?: string;
  day: number;
  /** CMDR-SELF-1: When true, caller writes its own combined self-fight fleet log line. */
  skipFleetLog?: boolean;
}

export interface CommanderWalletRewardResult extends CommanderRewardShareAmounts {
  pilot: PilotAccount;
  logEntry?: FleetLogEntry;
}

function applyWalletExpToGear(gear: GearUnit, expGained: number): GearUnit {
  let level = gear.level;
  let exp = gear.exp + Math.max(0, Math.round(expGained));
  let unspentPoints = gear.unspentPoints;
  const maxLevel = getMaxLevel();
  while (level < maxLevel) {
    const needed = Math.round(
      BALANCE_CONFIG.expBase * Math.pow(Math.max(1, Math.floor(level)), BALANCE_CONFIG.expExponent)
    );
    if (exp >= needed) {
      exp -= needed;
      level += 1;
      unspentPoints += BALANCE_CONFIG.statPointsPerLevel;
    } else {
      break;
    }
  }
  if (level >= maxLevel) exp = 0;
  return { ...gear, level, exp, unspentPoints };
}

/**
 * Pays 100% of the commander fleets' share of CR / WP / EXP directly to the chỉ huy's
 * own wallet (`pilot.credits`, `pilot.warPoints`, active GEAR EXP)
 * and appends a `fleetLog` line `"CMDR-X: +N CR, +N WP, +N EXP vào ví chỉ huy"`.
 */
export function applyCommanderWalletRewardShare(
  pilot: PilotAccount,
  input: CommanderWalletRewardInput,
  adminConfig?: Partial<AdminConfig> | null
): CommanderWalletRewardResult {
  const share = computeCommanderRewardShare(
    { cr: input.cr, wp: input.wp, exp: input.exp },
    input.cmdrGearSent,
    input.totalGearSent
  );
  if (
    share.ratio <= 0 ||
    (share.cmdrCr <= 0 && share.cmdrWp <= 0 && share.cmdrExp <= 0)
  ) {
    return { ...share, pilot };
  }

  let nextGears = pilot.gears;
  if (share.cmdrExp > 0) {
    const activeGear = pilot.gears?.[pilot.activeGearId];
    if (activeGear) {
      nextGears = {
        ...pilot.gears,
        [pilot.activeGearId]: applyWalletExpToGear(activeGear, share.cmdrExp),
      };
    }
  }

  const label =
    input.fleetLabel && input.fleetLabel.trim().length > 0
      ? input.fleetLabel.trim()
      : 'CMDR';
  const safeDay = Math.max(0, Math.floor(input.day));
  const logEntry: FleetLogEntry = {
    day: safeDay,
    faction: 'ally',
    fleetId: input.fleetId || 'cmdr_reward',
    kind: 'battle',
    params: {
      fleetLabel: label,
      cmdrCr: share.cmdrCr,
      cmdrWp: share.cmdrWp,
      cmdrExp: share.cmdrExp,
      cmdrGearSent: Math.max(0, Math.floor(input.cmdrGearSent)),
      totalGearSent: Math.max(0, Math.floor(input.totalGearSent)),
      ...(input.sectorId ? { sectorId: input.sectorId } : {}),
    },
    textVi: `${label}: +${share.cmdrCr} CR, +${share.cmdrWp} WP, +${share.cmdrExp} EXP vào ví chỉ huy`,
    textEn: `${label}: +${share.cmdrCr} CR, +${share.cmdrWp} WP, +${share.cmdrExp} EXP to commander wallet`,
  };

  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const nextPilot: PilotAccount = {
    ...pilot,
    credits: (pilot.credits ?? 0) + share.cmdrCr,
    warPoints: (pilot.warPoints ?? 0) + share.cmdrWp,
    gears: nextGears,
    ...(input.skipFleetLog
      ? {}
      : {
          fleetLog: appendFleetLog(
            pilot.fleetLog,
            [logEntry],
            fleetsCfg.fleetLogSize
          ),
        }),
  };

  return {
    ...share,
    pilot: nextPilot,
    ...(input.skipFleetLog ? {} : { logEntry }),
  };
}

// ---------------------------------------------------------------------------
// CMDR-1d3 — Automatic fight commander reward via calculateBattleRewards
// ---------------------------------------------------------------------------

export interface AutoBattleBaseRewardInput {
  enemyCount: number;
  enemyLevel: number;
  won: boolean;
  enemyDestroyed: number;
  rewardMult?: number;
  sectorId?: string;
  adminConfig?: Partial<AdminConfig> | null;
  gearLevel?: number;
}

export interface AutoBattleBaseRewardResult {
  creditsGained: number;
  warPointsGained: number;
  expGained: number;
}

/**
 * Computes the normal battle reward (CR, WP, EXP) for an automatic fight against
 * `enemyCount` enemies of `enemyLevel`, reusing `calculateBattleRewards` with the
 * exact win / loss rules (including soft cap, defeat caps, and low-level support bonus).
 */
export function computeAutoBattleBaseRewards(
  input: AutoBattleBaseRewardInput
): AutoBattleBaseRewardResult {
  const safeCount = Math.max(0, Math.floor(Number(input.enemyCount) || 0));
  if (safeCount <= 0) {
    return { creditsGained: 0, warPointsGained: 0, expGained: 0 };
  }
  const safeLevel = Math.max(1, Math.round(Number(input.enemyLevel) || 1));
  const safeDestroyed = Math.max(
    0,
    Math.min(safeCount, Math.floor(Number(input.enemyDestroyed) || 0))
  );
  const rewardMult =
    typeof input.rewardMult === 'number' &&
    Number.isFinite(input.rewardMult) &&
    input.rewardMult > 0
      ? input.rewardMult
      : BALANCE_CONFIG.rewardMultDefault;

  // calculateBattleRewards reads only `side`, `level`, `isBoss`, and `alive`.
  const syntheticEnemies: CombatUnit[] = [];
  for (let i = 0; i < safeCount; i++) {
    syntheticEnemies.push({
      side: 'enemy',
      level: safeLevel,
      isBoss: false,
      alive: i >= safeDestroyed,
    } as CombatUnit);
  }

  const rew = calculateBattleRewards(
    syntheticEnemies,
    Boolean(input.won),
    rewardMult,
    input.sectorId,
    true,
    input.adminConfig,
    input.gearLevel
  );
  return {
    creditsGained: Math.max(0, Math.round(rew.creditsGained)),
    warPointsGained: Math.max(0, Math.round(rew.warPointsGained)),
    expGained: Math.max(0, Math.round(rew.expGained)),
  };
}

/**
 * Pays the chỉ huy for his COMMANDER fleets' share of an automatic raid or frontier
 * skirmish using `calculateBattleRewards` × `cmdrGearSent / totalGearSent` (multiplied
 * once via `applyCommanderWalletRewardShare`). New money: takes nothing from any base
 * pot or the nation fund.
 */
export function payAutoClashCommanderReward(
  pilot: PilotAccount,
  input: AutoClashCommanderRewardInput,
  adminConfig?: Partial<AdminConfig> | null
): AutoClashCommanderRewardResult {
  const cmdrGearSent = Math.max(0, Math.floor(input.allyPlan.cmdrGearSent));
  const totalGearSent = Math.max(0, Math.floor(input.totalGearSent));
  if (cmdrGearSent <= 0 || totalGearSent <= 0) {
    return { pilot, paidCr: 0, paidWp: 0, paidExp: 0 };
  }

  const baseRew = computeAutoBattleBaseRewards({
    enemyCount: input.enemyCount,
    enemyLevel: input.enemyLevel,
    won: input.won,
    enemyDestroyed: input.won ? input.enemyCount : input.enemyDestroyed,
    sectorId: input.sectorId,
    adminConfig,
    gearLevel: pilot.gears?.[pilot.activeGearId]?.level,
  });

  const cmdrEntries = input.allyPlan.entries.filter(
    (e) => e.kind === 'commander' && e.sent > 0
  );
  const fleetId = cmdrEntries[0]?.fleetId ?? 'cmdr_reward';
  const fleetLabel =
    cmdrEntries.length > 0
      ? cmdrEntries.map((e) => e.fleetName).join(', ')
      : 'CMDR';

  const walletRes = applyCommanderWalletRewardShare(
    pilot,
    {
      cr: baseRew.creditsGained,
      wp: baseRew.warPointsGained,
      exp: baseRew.expGained,
      cmdrGearSent,
      totalGearSent,
      fleetId,
      fleetLabel,
      sectorId: input.sectorId,
      day: input.day,
      skipFleetLog: true,
    },
    adminConfig
  );

  let finalPilot = walletRes.pilot;
  if (!input.skipFleetLog) {
    const safeDay = Math.max(0, Math.floor(input.day));
    const battleType = sanitizeFleetBattleType(input.battleType ?? 'defend');
    const grouped = new Map<
      string,
      { fleetId: string; fleetName: string; weight: number }
    >();
    for (const e of cmdrEntries) {
      const prev = grouped.get(e.fleetId);
      if (prev) {
        prev.weight += Math.max(1, Math.floor(e.sent));
      } else {
        grouped.set(e.fleetId, {
          fleetId: e.fleetId,
          fleetName: e.fleetName || e.fleetId,
          weight: Math.max(1, Math.floor(e.sent)),
        });
      }
    }
    const participants =
      grouped.size > 0
        ? Array.from(grouped.values())
        : [{ fleetId, fleetName: fleetLabel, weight: Math.max(1, cmdrGearSent) }];
    const splits = splitCommanderRewardsByWeight(participants, {
      cr: walletRes.cmdrCr,
      wp: walletRes.cmdrWp,
      exp: walletRes.cmdrExp,
    });
    const baseVi = getFleetSectorDisplayName(input.sectorId, 'vi');
    const baseEn = getFleetSectorDisplayName(input.sectorId, 'en');
    const battleLogs: FleetLogEntry[] = splits.map((item) => {
      const tfMeta = resolveFleetTaskForceMeta(finalPilot, item.fleetId);
      return {
        day: safeDay,
        faction: 'ally',
        fleetId: item.fleetId,
        kind: 'battle',
        params: {
          fleetLabel: item.fleetName,
          fleetName: item.fleetName,
          sectorId: input.sectorId,
          baseNameVi: baseVi,
          baseNameEn: baseEn,
          won: Boolean(input.won),
          cmdrCr: item.cr,
          cmdrWp: item.wp,
          cmdrExp: item.exp,
          cmdrGearSent: item.weight,
          totalGearSent,
          ...(tfMeta.taskForceName ? { taskForceName: tfMeta.taskForceName } : {}),
        },
        textVi: `${item.fleetName}: +${item.cr} CR, +${item.wp} WP, +${item.exp} EXP vào ví chỉ huy`,
        textEn: `${item.fleetName}: +${item.cr} CR, +${item.wp} WP, +${item.exp} EXP to commander wallet`,
        battle: {
          day: safeDay,
          fleetId: item.fleetId,
          fleetName: item.fleetName,
          ...tfMeta,
          baseId: input.sectorId,
          battleType,
          won: Boolean(input.won),
          cr: item.cr,
          wp: item.wp,
          exp: item.exp,
        },
      };
    });
    const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
    finalPilot = {
      ...finalPilot,
      fleetLog: appendFleetLog(
        finalPilot.fleetLog,
        battleLogs,
        fleetsCfg.fleetLogSize
      ),
    };
  }

  return {
    pilot: finalPilot,
    paidCr: walletRes.cmdrCr,
    paidWp: walletRes.cmdrWp,
    paidExp: walletRes.cmdrExp,
  };
}

// ---------------------------------------------------------------------------
// CMDR-1d2 ITEM 1 — Commander loan CRUD & GEAR allocation views
// ---------------------------------------------------------------------------

export interface CommanderLoanActionResult {
  ok: boolean;
  reason?:
    | 'not_found'
    | 'wrong_kind'
    | 'invalid_sector'
    | 'invalid_gear'
    | 'no_loans';
  pilot: PilotAccount;
  loan?: CommanderGearLoan;
  removedCount?: number;
}

function formatLoanPurposeLabel(
  purpose: CommanderLoanPurpose,
  lang: 'vi' | 'en'
): string {
  if (lang === 'vi') {
    switch (purpose) {
      case 'defend':
        return 'phòng thủ tập kích';
      case 'mission':
        return 'nhiệm vụ căn cứ';
      case 'pirate':
        return 'truy quét cướp biển';
      case 'patrol':
        return 'tuần tra';
      case 'all':
        return 'mọi nhiệm vụ';
    }
  }
  switch (purpose) {
    case 'defend':
      return 'raid defense';
    case 'mission':
      return 'base mission';
    case 'pirate':
      return 'pirate hunt';
    case 'patrol':
      return 'patrol';
    case 'all':
      return 'all tasks';
  }
}

/**
 * CMDR-1d2 ITEM 1: Creates or updates an explicit commander GEAR lending order
 * without requiring an inbox request. Commander fleets only; `gear === null` means
 * as many as the base asks each time. Appends one `fleetLog` line.
 */
export function createLoan(
  pilot: PilotAccount,
  fleetId: string,
  sectorId: string,
  purpose: CommanderLoanPurpose,
  gear: number | null,
  opts?: {
    untilDay?: number | null;
    missionRef?: string | null;
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
  }
): CommanderLoanActionResult {
  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const fleet = pilot.fleets?.ally?.find((f) => f.id === fleetId);
  if (!fleet) {
    return { ok: false, reason: 'not_found', pilot };
  }
  if (!isCommanderFleet(fleet)) {
    return { ok: false, reason: 'wrong_kind', pilot };
  }
  const cleanSector = typeof sectorId === 'string' ? sectorId.trim() : '';
  if (!cleanSector) {
    return { ok: false, reason: 'invalid_sector', pilot };
  }
  let gearMax: number | null = null;
  if (gear !== null) {
    if (!Number.isFinite(gear) || Math.floor(gear) < 1) {
      return { ok: false, reason: 'invalid_gear', pilot };
    }
    gearMax = Math.floor(gear);
  }
  const untilDay =
    opts?.untilDay !== undefined &&
    opts.untilDay !== null &&
    Number.isFinite(opts.untilDay)
      ? Math.max(0, Math.floor(opts.untilDay))
      : null;
  const missionRef =
    typeof opts?.missionRef === 'string' && opts.missionRef.trim().length > 0
      ? opts.missionRef.trim()
      : undefined;

  const newLoan: CommanderGearLoan = {
    fleetId,
    sectorId: cleanSector,
    purpose,
    gearMax,
    untilDay,
    ...(missionRef !== undefined ? { missionRef } : {}),
  };

  const prev = Array.isArray(pilot.cmdrLoans) ? [...pilot.cmdrLoans] : [];
  const existingIdx = prev.findIndex(
    (l) =>
      l.fleetId === fleetId &&
      l.sectorId === cleanSector &&
      l.purpose === purpose &&
      (l.missionRef ?? undefined) === missionRef
  );
  if (existingIdx >= 0) {
    prev[existingIdx] = newLoan;
  } else {
    prev.push(newLoan);
  }

  const day = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const baseVi = getFleetSectorDisplayName(cleanSector, 'vi');
  const baseEn = getFleetSectorDisplayName(cleanSector, 'en');
  const capVi = gearMax === null ? 'theo nhu cầu' : `tối đa ${gearMax} GEAR`;
  const capEn = gearMax === null ? 'as needed' : `max ${gearMax} GEAR`;
  const logEntry: FleetLogEntry = {
    day,
    faction: 'ally',
    fleetId,
    kind: 'order_cmd',
    params: {
      fleetName: fleet.name,
      sectorId: cleanSector,
      purpose,
      gearMax: gearMax ?? 'unlimited',
    },
    textVi: `Chỉ huy cho ${baseVi} mượn ${fleet.name} (${formatLoanPurposeLabel(purpose, 'vi')}, ${capVi})`,
    textEn: `Commander lent ${fleet.name} to ${baseEn} (${formatLoanPurposeLabel(purpose, 'en')}, ${capEn})`,
  };

  return {
    ok: true,
    loan: newLoan,
    pilot: {
      ...pilot,
      cmdrLoans: prev,
      fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], fleetsCfg.fleetLogSize),
    },
  };
}

/**
 * CMDR-1d2 ITEM 1: Adjusts `gearMax` (`number >= 1` or `null`) on an existing
 * commander loan. Takes effect from the next job without disturbing running missions.
 * Appends one `fleetLog` line.
 */
export function setLoanGear(
  pilot: PilotAccount,
  fleetId: string,
  sectorId: string,
  purpose: CommanderLoanPurpose,
  gear: number | null,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
    standingOnly?: boolean;
  }
): CommanderLoanActionResult {
  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const prev = pilot.cmdrLoans;
  if (!Array.isArray(prev) || prev.length === 0) {
    return { ok: false, reason: 'no_loans', pilot };
  }
  let gearMax: number | null = null;
  if (gear !== null) {
    if (!Number.isFinite(gear) || Math.floor(gear) < 1) {
      return { ok: false, reason: 'invalid_gear', pilot };
    }
    gearMax = Math.floor(gear);
  }

  let matchedLoan: CommanderGearLoan | undefined;
  const next = prev.map((l) => {
    if (
      l.fleetId === fleetId &&
      l.sectorId === sectorId &&
      l.purpose === purpose &&
      (!opts?.standingOnly || isStandingCommanderLoan(l))
    ) {
      matchedLoan = { ...l, gearMax };
      return matchedLoan;
    }
    return l;
  });

  if (!matchedLoan) {
    return { ok: false, reason: 'not_found', pilot };
  }

  const fleet = pilot.fleets?.ally?.find((f) => f.id === fleetId);
  const fleetName = fleet?.name ?? fleetId;
  const day = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
  const baseEn = getFleetSectorDisplayName(sectorId, 'en');
  const capVi = gearMax === null ? 'không giới hạn' : `${gearMax} GEAR`;
  const capEn = gearMax === null ? 'unlimited' : `${gearMax} GEAR`;
  const logEntry: FleetLogEntry = {
    day,
    faction: 'ally',
    fleetId,
    kind: 'order_cmd',
    params: {
      fleetName,
      sectorId,
      purpose,
      gearMax: gearMax ?? 'unlimited',
    },
    textVi: `Chỉ huy điều chỉnh cho mượn ${fleetName} tại ${baseVi}: ${capVi}`,
    textEn: `Commander updated ${fleetName} loan at ${baseEn}: ${capEn}`,
  };

  return {
    ok: true,
    loan: matchedLoan,
    pilot: {
      ...pilot,
      cmdrLoans: next,
      fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], fleetsCfg.fleetLogSize),
    },
  };
}

/**
 * CMDR-1d2 ITEM 1: Recalls matching commander loan(s) for `(fleetId, sectorId, purpose?)`.
 * Nothing more is lent; GEAR already in a running mission finish it then return.
 * Resets the base's `cmdrHelp` mode back to `'ask'`. Appends one `fleetLog` line.
 */
export function recallLoan(
  pilot: PilotAccount,
  fleetId: string,
  sectorId: string,
  purpose?: CommanderLoanPurpose,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
  }
): CommanderLoanActionResult {
  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const prev = Array.isArray(pilot.cmdrLoans) ? pilot.cmdrLoans : [];
  const remaining = prev.filter(
    (l) =>
      !(
        l.fleetId === fleetId &&
        l.sectorId === sectorId &&
        (purpose === undefined || l.purpose === purpose)
      )
  );
  const removedCount = prev.length - remaining.length;
  const bs = pilot.baseStates?.[sectorId];
  const hasStandingLeft = remaining.some(
    (l) => l.sectorId === sectorId && isStandingCommanderLoan(l)
  );
  const needModeReset =
    bs !== undefined && bs.cmdrHelp === 'auto' && !hasStandingLeft;

  if (removedCount === 0 && !needModeReset) {
    return { ok: false, reason: 'no_loans', pilot, removedCount: 0 };
  }

  const fleet = pilot.fleets?.ally?.find((f) => f.id === fleetId);
  const fleetName = fleet?.name ?? fleetId;
  const day = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
  const baseEn = getFleetSectorDisplayName(sectorId, 'en');
  const logEntry: FleetLogEntry = {
    day,
    faction: 'ally',
    fleetId,
    kind: 'order_cmd',
    params: { fleetName, sectorId, removedCount },
    textVi: `Chỉ huy thu hồi lệnh cho mượn ${fleetName} tại ${baseVi}`,
    textEn: `Commander recalled ${fleetName} loan at ${baseEn}`,
  };

  const nextBaseStates =
    needModeReset && bs !== undefined
      ? {
          ...pilot.baseStates,
          [sectorId]: {
            ...bs,
            cmdrHelp: 'ask' as CommanderBaseHelpMode,
          },
        }
      : pilot.baseStates;

  const nextPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], fleetsCfg.fleetLogSize),
  };
  if (remaining.length > 0) {
    nextPilot.cmdrLoans = remaining;
  } else {
    delete nextPilot.cmdrLoans;
  }

  return { ok: true, removedCount, pilot: nextPilot };
}

/**
 * CMDR-1d2 ITEM 1: Recalls ALL commander loans across every base and resets affected
 * bases (and any `'auto'` base) back to `'ask'`. Running missions finish normally then return.
 * Appends one `fleetLog` line.
 */
export function recallAllLoans(
  pilot: PilotAccount,
  opts?: {
    currentDay?: number;
    adminConfig?: Partial<AdminConfig> | null;
  }
): CommanderLoanActionResult {
  const fleetsCfg = sanitizeFleetsConfig(opts?.adminConfig?.fleets);
  const prev = Array.isArray(pilot.cmdrLoans) ? pilot.cmdrLoans : [];
  const removedCount = prev.length;

  const affectedSectors = new Set<string>(prev.map((l) => l.sectorId));
  for (const [secId, bs] of Object.entries(pilot.baseStates ?? {})) {
    if (bs?.cmdrHelp === 'auto') {
      affectedSectors.add(secId);
    }
  }

  if (removedCount === 0 && affectedSectors.size === 0) {
    return { ok: false, reason: 'no_loans', pilot, removedCount: 0 };
  }

  let nextBaseStates = pilot.baseStates;
  if (affectedSectors.size > 0 && pilot.baseStates) {
    nextBaseStates = { ...pilot.baseStates };
    for (const secId of affectedSectors) {
      const bs = nextBaseStates[secId];
      if (bs) {
        nextBaseStates[secId] = {
          ...bs,
          cmdrHelp: 'ask',
        };
      }
    }
  }

  const day = Math.max(
    0,
    Math.floor(opts?.currentDay ?? pilot.worldClock?.worldDay ?? 0)
  );
  const logEntry: FleetLogEntry = {
    day,
    faction: 'ally',
    fleetId: 'cmdr_all',
    kind: 'order_cmd',
    params: { removedCount, bases: affectedSectors.size },
    textVi: `Chỉ huy thu hồi toàn bộ lệnh cho mượn GEAR (${removedCount} lệnh)`,
    textEn: `Commander recalled all GEAR lending orders (${removedCount} loan(s))`,
  };

  const nextPilot: PilotAccount = {
    ...pilot,
    baseStates: nextBaseStates,
    fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], fleetsCfg.fleetLogSize),
  };
  delete nextPilot.cmdrLoans;

  return { ok: true, removedCount, pilot: nextPilot };
}

/**
 * Removes completed one-job loans (`missionRef === completedRef`) or expired loans
 * (`untilDay !== null && untilDay < currentDay`).
 */
export function pruneCompletedCommanderLoans(
  pilot: PilotAccount,
  completedRef?: string | null,
  currentDay?: number
): PilotAccount {
  const prev = pilot.cmdrLoans;
  if (!Array.isArray(prev) || prev.length === 0) return pilot;
  const safeDay =
    currentDay !== undefined ? Math.max(0, Math.floor(currentDay)) : null;
  const next = prev.filter((l) => {
    if (completedRef && l.missionRef && l.missionRef === completedRef) {
      return false;
    }
    if (safeDay !== null && l.untilDay !== null && l.untilDay < safeDay) {
      return false;
    }
    return true;
  });
  if (next.length === prev.length) return pilot;
  const out: PilotAccount = { ...pilot };
  if (next.length > 0) out.cmdrLoans = next;
  else delete out.cmdrLoans;
  return out;
}

export interface FleetLentWhereEntry {
  sectorId: string;
  count: number;
  purpose: AutoMissionKind;
}

export interface CommanderFleetAllocationRow {
  fleetId: string;
  fleetName: string;
  /** Exact sum: free + lentNow + repairing + inBattle. */
  total: number;
  /** Current ready pool count (not flying in auto missions). */
  ready: number;
  escort: boolean;
  /** Posted base sectorId when status === 'at_base', else null. */
  posted: string | null;
  waiting: boolean;
  moving: boolean;
  /** Active loan maximum for this fleet: 0 = no loans, null = unlimited, number = sum of finite loan caps. */
  lentMax: number | null;
  /** GEAR currently flying in active auto missions. */
  lentNow: number;
  /** Breakdown of where `lentNow` GEAR are flying. */
  lentWhere: FleetLentWhereEntry[];
  /** GEAR currently repairing or pilots resting. */
  repairing: number;
  /** GEAR currently locked in an active manual battle (`status === 'in_battle'`). */
  inBattle: number;
  /** GEAR currently ready and not flying or in battle (`free + lentNow + repairing + inBattle === total`). */
  free: number;
  /** Ready GEAR not lent (excluding active loan commitments), not flying, not moving, not in battle. */
  unlentFree: number;
}

export interface CommanderAllocationTotals {
  total: number;
  /** Ready commander GEAR not lent, flying, moving, or in battle (national fleets excluded). */
  left: number;
  withCommanderFleets: number;
  withCommanderGear: number;
  waitingFleets: number;
  waitingGear: number;
}

export interface BaseCommanderAllocationRow {
  sectorId: string;
  postedGear: number;
  lentMax: number | null;
  lentNow: number;
}

export interface GearAllocationView {
  fleets: CommanderFleetAllocationRow[];
  totals: CommanderAllocationTotals;
  byBase: BaseCommanderAllocationRow[];
}

/**
 * CMDR-1d2 ITEM 1: Computes the commander GEAR allocation breakdown across every
 * commander fleet (excluding national fleets), commander totals, and per-base summaries.
 * Invariant per fleet: `free + lentNow + repairing + inBattle === total`.
 */
export function getGearAllocationView(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig> | null
): GearAllocationView {
  const allyFleets = pilot.fleets?.ally ?? [];
  const cmdrFleets = allyFleets.filter((f) => isCommanderFleet(f));
  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const loans = Array.isArray(pilot.cmdrLoans) ? pilot.cmdrLoans : [];
  const runs = Array.isArray(pilot.autoRuns) ? pilot.autoRuns : [];

  // Map currently flying commander GEAR by fleetId & sectorId
  const flyingByFleet = new Map<string, FleetLentWhereEntry[]>();
  const flyingBySector = new Map<string, number>();
  for (const run of runs) {
    if (!Array.isArray(run.fleetGroups)) continue;
    for (const fg of run.fleetGroups) {
      if (fg.kind !== 'commander' || fg.count <= 0) continue;
      const count = Math.floor(fg.count);
      const list = flyingByFleet.get(fg.fleetId) ?? [];
      list.push({ sectorId: run.sectorId, count, purpose: run.kind });
      flyingByFleet.set(fg.fleetId, list);
      flyingBySector.set(
        run.sectorId,
        (flyingBySector.get(run.sectorId) ?? 0) + count
      );
    }
  }

  const fleetRows: CommanderFleetAllocationRow[] = [];
  const baseMap = new Map<
    string,
    { postedGear: number; lentMax: number | null; hasLoan: boolean; lentNow: number }
  >();
  const ensureBase = (secId: string) => {
    let row = baseMap.get(secId);
    if (!row) {
      row = { postedGear: 0, lentMax: 0, hasLoan: false, lentNow: 0 };
      baseMap.set(secId, row);
    }
    return row;
  };

  let totalAll = 0;
  let leftAll = 0;
  let withCommanderFleets = 0;
  let withCommanderGear = 0;
  let waitingFleets = 0;
  let waitingGear = 0;

  for (const fleet of cmdrFleets) {
    const readyPool = Math.max(0, Math.floor(fleet.pool.ready));
    const repairing = Math.max(
      Array.isArray(fleet.pool.damagedUntil) ? fleet.pool.damagedUntil.length : 0,
      Array.isArray(fleet.pool.restUntil) ? fleet.pool.restUntil.length : 0
    );
    const lentWhere = flyingByFleet.get(fleet.id) ?? [];
    const lentNow = lentWhere.reduce((sum, e) => sum + e.count, 0);
    const inBattle = fleet.status === 'in_battle' ? readyPool : 0;
    const free = fleet.status === 'in_battle' ? 0 : readyPool;
    const total = free + lentNow + repairing + inBattle;

    const isEscort =
      fleet.status === 'escort' ||
      (fleet.status === 'in_battle' && fleet.preBattleStatus === 'escort');
    const isWaiting = fleet.status === 'capital';
    const isMoving = fleet.status === 'moving' || fleet.status === 'joining';
    const postedSector = fleet.status === 'at_base' ? fleet.locationId : null;

    // Active loans for this fleet (excluding paused escort loans while chỉ huy is elsewhere)
    let hasActiveLoan = false;
    let fleetLentMax: number | null = 0;
    let remainingLoanCommitment = 0;
    let hasUnlimitedLoan = false;

    for (const loan of loans) {
      if (loan.fleetId !== fleet.id) continue;
      if (!isCommanderLoanActiveOnDay(loan, currentDay)) continue;
      const source = resolveCommanderLoanSource(
        pilot,
        fleet,
        loan.sectorId,
        adminConfig
      );
      if (!source) continue;

      hasActiveLoan = true;
      const bRow = ensureBase(loan.sectorId);
      bRow.hasLoan = true;
      if (loan.gearMax === null) {
        fleetLentMax = null;
        hasUnlimitedLoan = true;
        bRow.lentMax = null;
      } else {
        const cap = Math.max(0, Math.floor(loan.gearMax));
        if (fleetLentMax !== null) fleetLentMax += cap;
        if (bRow.lentMax !== null) bRow.lentMax += cap;
        const flyingForLoan = getFlyingGearForLoan(pilot, loan);
        remainingLoanCommitment += Math.max(0, cap - flyingForLoan);
      }
    }

    const effectiveLentMax: number | null = hasActiveLoan ? fleetLentMax : 0;
    const unlentFree =
      isMoving || inBattle > 0
        ? 0
        : hasUnlimitedLoan
          ? 0
          : Math.max(0, free - remainingLoanCommitment);

    fleetRows.push({
      fleetId: fleet.id,
      fleetName: fleet.name,
      total,
      ready: readyPool,
      escort: isEscort,
      posted: postedSector,
      waiting: isWaiting,
      moving: isMoving,
      lentMax: effectiveLentMax,
      lentNow,
      lentWhere,
      repairing,
      inBattle,
      free,
      unlentFree,
    });

    totalAll += total;
    leftAll += unlentFree;
    if (isEscort) {
      withCommanderFleets += 1;
      withCommanderGear += unlentFree;
    }
    if (isWaiting) {
      waitingFleets += 1;
      waitingGear += unlentFree;
    }
    if (postedSector) {
      const bRow = ensureBase(postedSector);
      bRow.postedGear += total;
    }
  }

  for (const [secId, flyingCount] of flyingBySector.entries()) {
    const bRow = ensureBase(secId);
    bRow.lentNow += flyingCount;
  }

  const byBase: BaseCommanderAllocationRow[] = Array.from(baseMap.entries()).map(
    ([sectorId, row]) => ({
      sectorId,
      postedGear: row.postedGear,
      lentMax: row.hasLoan ? row.lentMax : 0,
      lentNow: row.lentNow,
    })
  );

  return {
    fleets: fleetRows,
    totals: {
      total: totalAll,
      left: leftAll,
      withCommanderFleets,
      withCommanderGear,
      waitingFleets,
      waitingGear,
    },
    byBase,
  };
}

export interface LoanPreviewSnapshot {
  fleetFree: number;
  allCommanderLeft: number;
  withCommanderGear: number;
  waitingGear: number;
}

export interface PreviewLoanResult {
  fleetId: string;
  sectorId: string;
  requested: number | null;
  effectiveDelta: number;
  before: LoanPreviewSnapshot;
  after: LoanPreviewSnapshot;
}

/**
 * CMDR-1d2 ITEM 1: Previews the free commander GEAR counts before and after lending
 * `n` (`null` = all remaining free GEAR of the fleet) from `fleetId` to `sectorId`.
 */
export function previewLoan(
  pilot: PilotAccount,
  fleetId: string,
  sectorId: string,
  n: number | null,
  adminConfig?: Partial<AdminConfig> | null
): PreviewLoanResult {
  const view = getGearAllocationView(pilot, adminConfig);
  const row = view.fleets.find((f) => f.fleetId === fleetId);
  const before: LoanPreviewSnapshot = {
    fleetFree: row?.unlentFree ?? 0,
    allCommanderLeft: view.totals.left,
    withCommanderGear: view.totals.withCommanderGear,
    waitingGear: view.totals.waitingGear,
  };

  let effectiveDelta = 0;
  if (row && !row.moving && row.inBattle === 0) {
    if (n === null) {
      effectiveDelta = before.fleetFree;
    } else if (Number.isFinite(n) && n > 0) {
      effectiveDelta = Math.max(0, Math.min(before.fleetFree, Math.floor(n)));
    }
  }

  const after: LoanPreviewSnapshot = {
    fleetFree: Math.max(0, before.fleetFree - effectiveDelta),
    allCommanderLeft: Math.max(0, before.allCommanderLeft - effectiveDelta),
    withCommanderGear: row?.escort
      ? Math.max(0, before.withCommanderGear - effectiveDelta)
      : before.withCommanderGear,
    waitingGear: row?.waiting
      ? Math.max(0, before.waitingGear - effectiveDelta)
      : before.waitingGear,
  };

  return {
    fleetId,
    sectorId,
    requested: n,
    effectiveDelta,
    before,
    after,
  };
}

// ---------------------------------------------------------------------------
// CMDR-1d2 ITEM 3 — One-time pick options & reservation for a base job
// (`CommanderPickOptions` & `getCommanderPickOptions` re-exported from `./fleets`)
// ---------------------------------------------------------------------------

/**
 * CMDR-1d2 ITEM 3: Reserves up to `min(pickCount, getCommanderPickOptions.max)`
 * commander GEAR for a single auto-mission run at `sectorId` (posted fleets first,
 * then escort fleets in priority order when the chỉ huy is at `sectorId`).
 */
export function reserveCommanderPickForAutoMission(
  pilot: PilotAccount,
  sectorId: string,
  pickCount: number,
  purpose: AutoMissionKind,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; fleetGroups: AutoMissionFleetGroup[]; picked: number } {
  const want = Math.max(0, Math.floor(pickCount));
  if (want <= 0 || !pilot.fleets) {
    return { pilot, fleetGroups: [], picked: 0 };
  }
  const opts = getCommanderPickOptions(pilot, sectorId, adminConfig, {
    includeSelfRuns: false,
  });
  let remaining = Math.min(want, opts.max);
  if (remaining <= 0) {
    return { pilot, fleetGroups: [], picked: 0 };
  }

  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  const safeDay = Math.max(0, Math.floor(currentDay));
  const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
  const baseEn = getFleetSectorDisplayName(sectorId, 'en');

  const candidates: Fleet[] = [];
  for (const f of pilot.fleets.ally) {
    if (
      isCommanderFleet(f) &&
      !isFleetWaitingInGatheringTaskForce(pilot, f) &&
      f.status === 'at_base' &&
      f.locationId === sectorId
    ) {
      candidates.push(f);
    }
  }
  if (getCommanderPosition(pilot, adminConfig) === sectorId) {
    for (const f of getEscortFleetsForBattle(pilot, fleetsCfg)) {
      if (f.status === 'escort') candidates.push(f);
    }
  }

  const takenById = new Map<string, number>();
  const fleetGroups: AutoMissionFleetGroup[] = [];
  const logs: FleetLogEntry[] = [];
  let picked = 0;

  for (const fleet of candidates) {
    if (remaining <= 0) break;
    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    const take = Math.min(remaining, ready);
    if (take <= 0) continue;
    remaining -= take;
    picked += take;
    takenById.set(fleet.id, (takenById.get(fleet.id) ?? 0) + take);
    fleetGroups.push({ fleetId: fleet.id, count: take, kind: 'commander' });
    logs.push({
      day: safeDay,
      faction: 'ally',
      fleetId: fleet.id,
      kind: 'battle',
      params: {
        logPhase: 'support',
        fleetName: fleet.name,
        sectorId,
        purpose,
        lent: take,
        oneTimePick: true,
      },
      textVi: `Chỉ huy cử ${take} GEAR từ ${fleet.name} tham gia ${formatLoanPurposeLabel(purpose, 'vi')} tại ${baseVi}`,
      textEn: `Commander sent ${take} GEAR from ${fleet.name} for ${formatLoanPurposeLabel(purpose, 'en')} at ${baseEn}`,
    });
  }

  if (picked <= 0) {
    return { pilot, fleetGroups: [], picked: 0 };
  }

  const nextAlly = pilot.fleets.ally.map((f) => {
    const take = takenById.get(f.id) ?? 0;
    if (take <= 0) return f;
    return {
      ...f,
      pool: {
        ...f.pool,
        ready: Math.max(0, Math.floor(f.pool.ready) - take),
      },
    };
  });

  return {
    pilot: {
      ...pilot,
      fleets: {
        ...pilot.fleets,
        ally: nextAlly,
      },
      fleetLog: appendFleetLog(pilot.fleetLog, logs, fleetsCfg.fleetLogSize),
    },
    fleetGroups,
    picked,
  };
}

/**
 * CMDR-SELF-1 ITEM 2: Reserves ready GEAR from ONE specific commander fleet (`fleetId`)
 * standing at `sectorId` (escort at commander pos, capital/waiting at allied capital, or posted at_base).
 */
export function reserveSingleCommanderFleetForAutoMission(
  pilot: PilotAccount,
  fleetId: string,
  sectorId: string,
  pickCount: number,
  adminConfig?: Partial<AdminConfig> | null
): { pilot: PilotAccount; fleetGroups: AutoMissionFleetGroup[]; picked: number } {
  const want = Math.max(0, Math.floor(pickCount));
  if (want <= 0 || !pilot.fleets || !fleetId || !sectorId) {
    return { pilot, fleetGroups: [], picked: 0 };
  }
  const fleet = pilot.fleets.ally.find(
    (f) => f.id === fleetId && isCommanderFleet(f)
  );
  if (!fleet) return { pilot, fleetGroups: [], picked: 0 };

  const alliedCapId = getCapitalSectorIdForFaction(pilot, 'ally');
  const standsHere =
    (fleet.status === 'at_base' && fleet.locationId === sectorId) ||
    (fleet.status === 'escort' &&
      getCommanderPosition(pilot, adminConfig) === sectorId) ||
    (fleet.status === 'capital' &&
      (fleet.locationId === sectorId || alliedCapId === sectorId));
  if (!standsHere) return { pilot, fleetGroups: [], picked: 0 };

  const ready = Math.max(0, Math.floor(fleet.pool.ready));
  const take = Math.min(want, ready);
  if (take <= 0) return { pilot, fleetGroups: [], picked: 0 };

  const nextAlly = pilot.fleets.ally.map((f) =>
    f.id === fleet.id
      ? {
          ...f,
          pool: {
            ...f.pool,
            ready: Math.max(0, Math.floor(f.pool.ready) - take),
          },
        }
      : f
  );

  return {
    pilot: {
      ...pilot,
      fleets: {
        ...pilot.fleets,
        ally: nextAlly,
      },
    },
    fleetGroups: [{ fleetId: fleet.id, count: take, kind: 'commander' }],
    picked: take,
  };
}

// ---------------------------------------------------------------------------
// CMDR-1d2 ITEM 2 — Base help requests ('cmdr_help' inbox item & handler)
// ---------------------------------------------------------------------------

function estimateBaseCommittedGearForCheck(
  pilot: PilotAccount,
  sectorId: string,
  column: ForceCommitColumnId,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const life = pilot.baseStates?.[sectorId]?.life;
  if (!life) return 0;
  const fcCfg = sanitizeForceCommitConfig(adminConfig?.forceCommit);
  const pools: Array<{
    group: 'garrison' | 'local' | 'orbital' | 'patrol';
    ready: number;
  }> = [
    { group: 'garrison', ready: Math.max(0, Math.floor(life.garrison?.ready ?? 0)) },
    { group: 'local', ready: Math.max(0, Math.floor(life.localSquad?.ready ?? 0)) },
    { group: 'orbital', ready: Math.max(0, Math.floor(life.support?.ready ?? 0)) },
    { group: 'patrol', ready: Math.max(0, Math.floor(life.patrolSquad?.ready ?? 0)) },
  ];
  let total = 0;
  for (const p of pools) {
    if (p.ready <= 0) continue;
    const { pct } = getEffectiveForceCommitPct(
      pilot,
      sectorId,
      p.group,
      column,
      fcCfg
    );
    if (pct <= 0) continue;
    total += Math.min(p.ready, Math.ceil((p.ready * pct) / 100));
  }
  return total;
}

function getPostedNationalHelperGearForCheck(
  pilot: PilotAccount,
  sectorId: string,
  column: 'defend' | 'patrol' | 'pirate',
  adminConfig?: Partial<AdminConfig> | null
): number {
  if (!pilot.fleets) return 0;
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!fleetsCfg.switchOn) return 0;
  const supportCfg = sanitizeFleetSupportConfig(fleetsCfg.support);
  const bs = pilot.baseStates?.[sectorId];
  const eligible = getEligibleFleetsForSector(pilot, 'ally', sectorId, fleetsCfg);
  let total = 0;
  for (const f of eligible) {
    if (isCommanderFleet(f)) continue;
    const ready = Math.max(0, Math.floor(f.pool.ready));
    if (ready <= 0) continue;
    if (column === 'defend') {
      const pct = Math.max(
        0,
        Math.min(100, Number(f.missionPct?.defend ?? DEFAULT_FLEET_MISSION_PCT.defend) || 0)
      );
      if (pct > 0) total += Math.min(ready, Math.ceil((ready * pct) / 100));
    } else {
      const cap = resolveFleetHelpMaxGear(f, bs, supportCfg);
      total += cap === null ? ready : Math.min(ready, cap);
    }
  }
  return total;
}

function pickLocalCommanderHelper(
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): Fleet | null {
  if (!pilot.fleets) return null;
  const candidates: Fleet[] = [];
  for (const f of pilot.fleets.ally) {
    if (!isCommanderFleet(f)) continue;
    if (isFleetWaitingInGatheringTaskForce(pilot, f)) continue;
    if (Math.max(0, Math.floor(f.pool.ready)) <= 0) continue;
    if (
      (f.status === 'at_base' || f.status === 'capital') &&
      f.locationId === sectorId
    ) {
      candidates.push(f);
    }
  }
  if (getCommanderPosition(pilot, adminConfig) === sectorId) {
    for (const f of getEscortFleetsForBattle(pilot)) {
      if (f.status === 'escort' && Math.max(0, Math.floor(f.pool.ready)) > 0) {
        candidates.push(f);
      }
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => Math.floor(b.pool.ready) - Math.floor(a.pool.ready));
  return candidates[0];
}

function pickDefendCommanderHelper(
  pilot: PilotAccount,
  sectorId: string,
  currentDay: number,
  raidDeadlineDay: number,
  adminConfig?: Partial<AdminConfig> | null
): Fleet | null {
  const local = pickLocalCommanderHelper(pilot, sectorId, adminConfig);
  if (local) return local;
  if (!pilot.fleets) return null;
  const maxTravelDays = Math.max(0, raidDeadlineDay - currentDay);
  const candidates: Array<{ fleet: Fleet; days: number }> = [];
  for (const f of pilot.fleets.ally) {
    if (!isCommanderFleet(f)) continue;
    if (isFleetWaitingInGatheringTaskForce(pilot, f)) continue;
    if (f.status !== 'at_base' && f.status !== 'capital') continue;
    if (Math.max(0, Math.floor(f.pool.ready)) <= 0) continue;
    const route = computeRoute(
      pilot,
      'ally',
      f.locationId,
      sectorId,
      f,
      adminConfig
    );
    if (!route) continue;
    if (route.totalDays <= maxTravelDays) {
      candidates.push({ fleet: f, days: route.totalDays });
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort(
    (a, b) =>
      a.days - b.days || Math.floor(b.fleet.pool.ready) - Math.floor(a.fleet.pool.ready)
  );
  return candidates[0].fleet;
}

function estimateMissionEnemyCountForCheck(
  sectorId: string,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const sector = getSectorById(sectorId);
  const range = adminConfig?.sectorSizeRanges?.[sectorId] ?? sector?.sizeRange;
  if (range) {
    if (typeof range.fixed === 'number' && Number.isFinite(range.fixed) && range.fixed >= 1) {
      return Math.max(1, Math.floor(range.fixed));
    }
    if (range.wide && Array.isArray(range.wide.enemies) && range.wide.enemies.length >= 2) {
      const [lo, hi] = range.wide.enemies;
      if (Number.isFinite(lo) && Number.isFinite(hi)) {
        return Math.max(1, Math.round((lo + hi) / 2));
      }
    }
    if (range.weights && typeof range.weights === 'object') {
      let wSum = 0;
      let valSum = 0;
      for (const [k, w] of Object.entries(range.weights)) {
        const size = Number(k);
        const weight = Number(w);
        if (Number.isFinite(size) && size >= 1 && Number.isFinite(weight) && weight > 0) {
          wSum += weight;
          valSum += size * weight;
        }
      }
      if (wSum > 0) {
        return Math.max(1, Math.round(valSum / wSum));
      }
    }
  }
  return Math.max(1, Math.floor(sector?.squadSize ?? 4));
}

export interface CheckCommanderHelpRequestsResult {
  pilot: PilotAccount;
  createdIds: string[];
}

/**
 * CMDR-1d2 ITEM 2: Scans allied bases in `'ask'` mode for jobs short of GEAR after
 * national fleets posted there:
 * 1) Announced enemy raid (`purpose: 'defend'`, deadline = raid day)
 * 2) Expiring base combat mission (`purpose: 'mission'`, deadline = min(expiresDay, day + helpDeadlineDays))
 * 3) Active pirate incident (`purpose: 'pirate'`)
 * Routine patrol NEVER asks. At most one open `'cmdr_help'` item per base; after
 * reject or expiry the base waits `helpRetryDays` (default 30) before asking again.
 */
export function checkCommanderHelpRequestsForDay(
  pilot: PilotAccount,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null
): CheckCommanderHelpRequestsResult {
  // CMDR-1f ITEM 6: Always repair orphan 'auto' bases with no standing loan on daily pass.
  let workingPilot = repairOrphanAutoHelpBases(pilot);

  if (!workingPilot.fleets || !Array.isArray(workingPilot.fleets.ally)) {
    return { pilot: workingPilot, createdIds: [] };
  }
  const fleetsCfg = sanitizeFleetsConfig(adminConfig?.fleets);
  if (!fleetsCfg.switchOn) return { pilot: workingPilot, createdIds: [] };
  const cmdrCfg = sanitizeCommanderFleetsConfig(fleetsCfg.commander);
  if (!cmdrCfg.switchOn) return { pilot: workingPilot, createdIds: [] };

  const hasAnyCmdrFleet = workingPilot.fleets.ally.some((f) =>
    isCommanderFleet(f)
  );
  if (!hasAnyCmdrFleet) return { pilot: workingPilot, createdIds: [] };

  const safeDay = Math.max(0, Math.floor(currentDay));
  const helpDeadlineDays = Math.max(1, Math.floor(cmdrCfg.helpDeadlineDays ?? 3));
  const helpRetryDays = Math.max(0, Math.floor(cmdrCfg.helpRetryDays ?? 30));
  const defaultHelpMode = sanitizeCommanderBaseHelpMode(cmdrCfg.helpMode, 'ask');
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const daysPerMonth = Math.max(1, Math.floor(adminConfig?.worldTime?.daysPerMonth ?? 30));
  const activeRunSources = new Set(
    (workingPilot.autoRuns ?? [])
      .map((r) => r.sourceId)
      .filter((id): id is string => Boolean(id))
  );

  const createdIds: string[] = [];

  /**
   * CMDR-1f ITEM 7: Checks whether an `'auto'` base has all matching standing loans'
   * `gearMax` fully used (never asks when any matching standing loan has `gearMax === null`)
   * and returns spare helper + `used`/`max` metadata when extra GEAR can be lent.
   */
  const evaluateAutoExtraForJob = (
    sectorId: string,
    jobPurpose: 'defend' | 'mission' | 'pirate',
    missionRef: string,
    need: number,
    committedByFleet: Map<string, number>,
    inboxItems: ReadonlyArray<{
      kind: string;
      status: string;
      sectorId?: string;
      payload?: unknown;
    }>,
    raidDeadlineDay?: number
  ): {
    helper: Fleet;
    gear: number;
    used: number;
    max: number;
    missing: number;
    standingFleetId: string;
    standingPurpose: CommanderLoanPurpose;
    standingMax: number;
  } | null => {
    if (need <= 0) return null;
    // After granting fewer than asked, ask again only for a NEW job that is short.
    const alreadyGrantedForJob = inboxItems.some(
      (it) =>
        it.kind === 'cmdr_help' &&
        it.sectorId === sectorId &&
        it.status === 'approved' &&
        (it.payload as Record<string, unknown> | undefined)?.extra === true &&
        (it.payload as Record<string, unknown> | undefined)?.missionRef === missionRef
    );
    if (alreadyGrantedForJob) return null;

    const standingLoans = (workingPilot.cmdrLoans ?? []).filter(
      (l) =>
        l.sectorId === sectorId &&
        isStandingCommanderLoan(l) &&
        loanMatchesPurpose(l.purpose, jobPurpose)
    );
    if (standingLoans.length === 0) return null;
    // Standing loan with gearMax === null NEVER asks for more.
    if (standingLoans.some((l) => l.gearMax === null)) return null;

    let standingMax = 0;
    let standingUsed = 0;
    for (const loan of standingLoans) {
      const cap = Math.max(0, Math.floor(loan.gearMax!));
      standingMax += cap;
      const flying = getFlyingGearForLoan(workingPilot, loan);
      const committed = committedByFleet.get(loan.fleetId) ?? 0;
      standingUsed += Math.min(cap, flying + committed);
    }
    if (standingMax <= 0 || standingUsed < standingMax) return null;

    // Pick a helper with spare ready GEAR not already flying or committed to this job.
    let helper: Fleet | null = null;
    let spareReady = 0;
    const primaryStanding = standingLoans[0];

    for (const loan of standingLoans) {
      const f = workingPilot.fleets?.ally?.find((fl) => fl.id === loan.fleetId);
      if (!f || !resolveCommanderLoanSource(workingPilot, f, sectorId, adminConfig)) {
        continue;
      }
      const committed = committedByFleet.get(f.id) ?? 0;
      const spare = Math.max(0, Math.floor(f.pool.ready) - committed);
      if (spare > spareReady) {
        helper = f;
        spareReady = spare;
      }
    }

    if (!helper || spareReady <= 0) {
      const fallback =
        jobPurpose === 'defend' && typeof raidDeadlineDay === 'number'
          ? pickDefendCommanderHelper(
              workingPilot,
              sectorId,
              safeDay,
              raidDeadlineDay,
              adminConfig
            )
          : pickLocalCommanderHelper(workingPilot, sectorId, adminConfig);
      if (fallback) {
        const committed = committedByFleet.get(fallback.id) ?? 0;
        const spare = Math.max(0, Math.floor(fallback.pool.ready) - committed);
        if (spare > 0) {
          helper = fallback;
          spareReady = spare;
        }
      }
    }

    if (!helper || spareReady <= 0) return null;
    const gear = Math.min(need, spareReady);
    if (gear <= 0) return null;

    return {
      helper,
      gear,
      used: standingUsed,
      max: standingMax,
      missing: need,
      standingFleetId: primaryStanding.fleetId,
      standingPurpose: primaryStanding.purpose,
      standingMax: Math.max(1, Math.floor(primaryStanding.gearMax!)),
    };
  };

  for (const node of getMapNodes()) {
    const sectorId = node.id;
    const bs = workingPilot.baseStates?.[sectorId];
    if (!bs || !bs.life) continue;
    if (getSectorFaction(workingPilot, sectorId) !== 'allied') continue;

    const mode: CommanderBaseHelpMode = bs.cmdrHelp ?? defaultHelpMode;
    if (mode !== 'ask' && mode !== 'auto') continue;
    const isAutoMode = mode === 'auto';

    // At most one open cmdr_help item per base
    const inboxItems = workingPilot.nationInbox?.items ?? [];
    if (
      inboxItems.some(
        (it) =>
          it.kind === 'cmdr_help' &&
          it.status === 'open' &&
          it.sectorId === sectorId
      )
    ) {
      continue;
    }

    // Cooldown after reject or expiry (helpRetryDays = 30)
    if (
      typeof bs.cmdrHelpRetryAfterDay === 'number' &&
      safeDay < bs.cmdrHelpRetryAfterDay
    ) {
      continue;
    }
    const blockedByHistory = inboxItems.some(
      (it) =>
        it.kind === 'cmdr_help' &&
        it.sectorId === sectorId &&
        (it.status === 'rejected' || it.status === 'expired') &&
        typeof it.resolvedDay === 'number' &&
        safeDay < it.resolvedDay + helpRetryDays
    );
    if (blockedByHistory) continue;

    let request: {
      purpose: 'defend' | 'mission' | 'pirate';
      missionRef: string;
      helper: Fleet;
      gear: number;
      baseGear: number;
      enemyCount: number;
      deadlineDay: number;
      jobStartDay: number;
      extra?: boolean;
      used?: number;
      max?: number;
      missing?: number;
      standingFleetId?: string;
      standingPurpose?: CommanderLoanPurpose;
      standingMax?: number;
    } | null = null;

    const isBorderBase = neighbours(sectorId).some(
      (nb) => getSectorFaction(workingPilot, nb) === 'hostile'
    );

    let borderHelpFallback: {
      purpose: 'defend' | 'mission' | 'pirate';
      missionRef: string;
      need: number;
      baseGear: number;
      enemyCount: number;
      deadlineDay: number;
      jobStartDay: number;
    } | null = null;

    // 1) Announced enemy raid ('defend')
    const effectiveRaidDeadline =
      bs.underAttack &&
      typeof bs.raidDeadlineDay === 'number' &&
      bs.raidDeadlineDay > safeDay
        ? bs.raidDeadlineDay
        : bs.underAttack && bs.raidDeadlineDay === undefined && isBorderBase
          ? safeDay + helpDeadlineDays
          : null;
    if (effectiveRaidDeadline !== null) {
      const baseGear = estimateBaseCommittedGearForCheck(
        workingPilot,
        sectorId,
        'defend',
        adminConfig
      );
      const nationalGear = getPostedNationalHelperGearForCheck(
        workingPilot,
        sectorId,
        'defend',
        adminConfig
      );
      const existingPlan = planAutoClashFleetSupport(
        workingPilot,
        'ally',
        sectorId,
        'defend',
        adminConfig
      );
      const attackerState = bs.attackFromSectorId
        ? workingPilot.baseStates?.[bs.attackFromSectorId]
        : undefined;
      const enemyBaseGear = attackerState?.life
        ? Math.max(
            1,
            Math.floor(attackerState.life.garrison?.ready ?? 0) +
              Math.floor(attackerState.life.localSquad?.ready ?? 0) +
              Math.floor(attackerState.life.support?.ready ?? 0)
          )
        : 10;
      const enemyFleetGear = bs.attackFromSectorId
        ? planAutoClashFleetSupport(
            workingPilot,
            'enemy',
            bs.attackFromSectorId,
            'assault',
            adminConfig
          ).totalGearSent
        : 0;
      const enemyCount = Math.max(1, enemyBaseGear + enemyFleetGear);
      const covered = baseGear + nationalGear + existingPlan.cmdrGearSent;
      const need = Math.max(0, enemyCount - covered);
      const raidRef = `raid:${sectorId}:${effectiveRaidDeadline}`;
      if (need > 0) {
        if (isAutoMode) {
          const committedByFleet = new Map<string, number>();
          for (const e of existingPlan.entries) {
            if (e.kind === 'commander') {
              committedByFleet.set(
                e.fleetId,
                (committedByFleet.get(e.fleetId) ?? 0) + e.sent
              );
            }
          }
          const extra = evaluateAutoExtraForJob(
            sectorId,
            'defend',
            raidRef,
            need,
            committedByFleet,
            inboxItems,
            effectiveRaidDeadline
          );
          if (extra) {
            request = {
              purpose: 'defend',
              missionRef: raidRef,
              helper: extra.helper,
              gear: extra.gear,
              baseGear,
              enemyCount,
              deadlineDay: effectiveRaidDeadline,
              jobStartDay: effectiveRaidDeadline,
              extra: true,
              used: extra.used,
              max: extra.max,
              missing: extra.missing,
              standingFleetId: extra.standingFleetId,
              standingPurpose: extra.standingPurpose,
              standingMax: extra.standingMax,
            };
          }
        } else {
          const helper = pickDefendCommanderHelper(
            workingPilot,
            sectorId,
            safeDay,
            effectiveRaidDeadline,
            adminConfig
          );
          if (helper) {
            const ready = Math.max(0, Math.floor(helper.pool.ready));
            const gear = Math.min(need, ready);
            if (gear > 0) {
              request = {
                purpose: 'defend',
                missionRef: raidRef,
                helper,
                gear,
                baseGear,
                enemyCount,
                deadlineDay: effectiveRaidDeadline,
                jobStartDay: effectiveRaidDeadline,
              };
            }
          }
          if (!request && isBorderBase) {
            borderHelpFallback = {
              purpose: 'defend',
              missionRef: raidRef,
              need,
              baseGear,
              enemyCount,
              deadlineDay: effectiveRaidDeadline,
              jobStartDay: effectiveRaidDeadline,
            };
          }
        }
      }
    }

    // 2) Expiring base combat mission ('mission')
    if (!request && Array.isArray(bs.life.missions) && bs.life.missions.length > 0) {
      const baseGear = estimateBaseCommittedGearForCheck(
        workingPilot,
        sectorId,
        'patrol',
        adminConfig
      );
      const nationalGear = getPostedNationalHelperGearForCheck(
        workingPilot,
        sectorId,
        'patrol',
        adminConfig
      );
      const enemyCount = estimateMissionEnemyCountForCheck(sectorId, adminConfig);
      for (const m of bs.life.missions) {
        if (!m || m.kind === 'trinh_sat') continue;
        if (m.expiresDay <= safeDay) continue;
        if (activeRunSources.has(m.id)) continue;
        const offers = getCommanderLendable(
          workingPilot,
          sectorId,
          'mission',
          Number.MAX_SAFE_INTEGER,
          adminConfig,
          { sourceId: m.id, currentDay: safeDay }
        );
        const alreadyLoaned = offers.reduce((sum, o) => sum + o.count, 0);
        const need = Math.max(0, enemyCount - (baseGear + nationalGear + alreadyLoaned));
        if (need <= 0) continue;
        const deadlineDay = Math.max(
          safeDay,
          Math.min(m.expiresDay, safeDay + helpDeadlineDays)
        );
        if (isAutoMode) {
          const committedByFleet = new Map<string, number>();
          for (const o of offers) {
            committedByFleet.set(
              o.fleetId,
              (committedByFleet.get(o.fleetId) ?? 0) + o.count
            );
          }
          const extra = evaluateAutoExtraForJob(
            sectorId,
            'mission',
            m.id,
            need,
            committedByFleet,
            inboxItems
          );
          if (!extra) continue;
          request = {
            purpose: 'mission',
            missionRef: m.id,
            helper: extra.helper,
            gear: extra.gear,
            baseGear,
            enemyCount,
            deadlineDay,
            jobStartDay: m.expiresDay,
            extra: true,
            used: extra.used,
            max: extra.max,
            missing: extra.missing,
            standingFleetId: extra.standingFleetId,
            standingPurpose: extra.standingPurpose,
            standingMax: extra.standingMax,
          };
          break;
        }
        const helper = pickLocalCommanderHelper(workingPilot, sectorId, adminConfig);
        if (!helper) {
          if (isBorderBase && !borderHelpFallback) {
            borderHelpFallback = {
              purpose: 'mission',
              missionRef: m.id,
              need,
              baseGear,
              enemyCount,
              deadlineDay,
              jobStartDay: m.expiresDay,
            };
          }
          continue;
        }
        const ready = Math.max(0, Math.floor(helper.pool.ready));
        const gear = Math.min(need, ready);
        if (gear <= 0) continue;
        request = {
          purpose: 'mission',
          missionRef: m.id,
          helper,
          gear,
          baseGear,
          enemyCount,
          deadlineDay,
          jobStartDay: m.expiresDay,
        };
        break;
      }
    }

    // 3) Active pirate incident ('pirate')
    if (
      !request &&
      Array.isArray(workingPilot.pirateIncidents) &&
      workingPilot.pirateIncidents.length > 0
    ) {
      const baseGear = estimateBaseCommittedGearForCheck(
        workingPilot,
        sectorId,
        'pirate',
        adminConfig
      );
      const nationalGear = getPostedNationalHelperGearForCheck(
        workingPilot,
        sectorId,
        'pirate',
        adminConfig
      );
      for (const inc of workingPilot.pirateIncidents) {
        if (!inc || inc.nodeId !== sectorId) continue;
        if (activeRunSources.has(inc.id)) continue;
        const enemyCount = Math.max(1, Math.floor(inc.size || 4));
        const offers = getCommanderLendable(
          workingPilot,
          sectorId,
          'pirate',
          Number.MAX_SAFE_INTEGER,
          adminConfig,
          { sourceId: inc.id, currentDay: safeDay }
        );
        const alreadyLoaned = offers.reduce((sum, o) => sum + o.count, 0);
        const need = Math.max(0, enemyCount - (baseGear + nationalGear + alreadyLoaned));
        if (need <= 0) continue;
        const approxExpiryDay = Math.max(
          safeDay + 1,
          Math.floor(inc.expiresMonth * daysPerMonth)
        );
        const deadlineDay = Math.max(
          safeDay,
          Math.min(approxExpiryDay, safeDay + helpDeadlineDays)
        );
        if (isAutoMode) {
          const committedByFleet = new Map<string, number>();
          for (const o of offers) {
            committedByFleet.set(
              o.fleetId,
              (committedByFleet.get(o.fleetId) ?? 0) + o.count
            );
          }
          const extra = evaluateAutoExtraForJob(
            sectorId,
            'pirate',
            inc.id,
            need,
            committedByFleet,
            inboxItems
          );
          if (!extra) continue;
          request = {
            purpose: 'pirate',
            missionRef: inc.id,
            helper: extra.helper,
            gear: extra.gear,
            baseGear,
            enemyCount,
            deadlineDay,
            jobStartDay: approxExpiryDay,
            extra: true,
            used: extra.used,
            max: extra.max,
            missing: extra.missing,
            standingFleetId: extra.standingFleetId,
            standingPurpose: extra.standingPurpose,
            standingMax: extra.standingMax,
          };
          break;
        }
        const helper = pickLocalCommanderHelper(workingPilot, sectorId, adminConfig);
        if (!helper) {
          if (isBorderBase && !borderHelpFallback) {
            borderHelpFallback = {
              purpose: 'pirate',
              missionRef: inc.id,
              need,
              baseGear,
              enemyCount,
              deadlineDay,
              jobStartDay: approxExpiryDay,
            };
          }
          continue;
        }
        const ready = Math.max(0, Math.floor(helper.pool.ready));
        const gear = Math.min(need, ready);
        if (gear <= 0) continue;
        request = {
          purpose: 'pirate',
          missionRef: inc.id,
          helper,
          gear,
          baseGear,
          enemyCount,
          deadlineDay,
          jobStartDay: approxExpiryDay,
        };
        break;
      }
    }

    if (!request && !borderHelpFallback) continue;

    // CMDR-AUTO-2 ITEM 4: When a border base asks for help and no task force is assigned
    // to that base yet, build an auto 'border' task force from free smart-auto fleets
    // (list: [sectorId], no time limit, dispatch at once). Never build two auto teams for one base.
    interface AutoHelpTaskForceInfo {
      taskForceId: string;
      name: string;
      mission: 'border';
      assignedBy: 'auto';
      list: string[];
      leaderId: string | null;
      leaderName: string | null;
      fleets: Array<{ fleetId: string; name: string; gear: number }>;
      totalGear: number;
    }

    let autoTaskForce: AutoHelpTaskForceInfo | null = null;
    let autoTaskForceStatus: 'created' | 'no_free_fleet' | 'already_assigned' | undefined;
    let noFreeFleet = false;

    if (isBorderBase) {
      if (hasTaskForceAssignedToSector(workingPilot, sectorId)) {
        autoTaskForceStatus = 'already_assigned';
      } else {
        const neededGear = request ? request.gear : borderHelpFallback!.need;
        const freeSmartCandidates: Array<{
          fleet: Fleet;
          ready: number;
          hops: number;
        }> = [];
        for (const f of workingPilot.fleets?.ally ?? []) {
          if (!isCommanderFleet(f)) continue;
          const sfOff = f.selfFight?.off === true;
          const sfMode = f.selfFight?.mode ?? 'smart';
          if (sfOff || sfMode !== 'smart') continue;
          if (f.taskForceId) continue;
          if (isFleetWaitingInGatheringTaskForce(workingPilot, f)) continue;
          if (f.status !== 'at_base' && f.status !== 'capital') continue;
          if (f.detachedFrom || f.pendingOrder || f.blockedBy) continue;
          if (f.orderedBy === 'commander') continue;
          if (f.currentOrder && f.currentOrder.kind !== 'wait') continue;
          const hasRunningSelf = (workingPilot.autoRuns ?? []).some(
            (r) => r.selfFleetId === f.id && r.round < r.rounds
          );
          if (hasRunningSelf) continue;
          const ready = Math.max(0, Math.floor(f.pool.ready));
          if (ready <= 0) continue;
          // Do not pull a fleet off another base that is currently under attack
          if (
            f.locationId !== sectorId &&
            workingPilot.baseStates?.[f.locationId]?.underAttack === true
          ) {
            continue;
          }
          const hops =
            f.locationId === sectorId
              ? 0
              : computeFleetTravelHops(workingPilot, 'ally', f.locationId, sectorId);
          if (hops === null) continue;
          freeSmartCandidates.push({ fleet: f, ready, hops });
        }

        freeSmartCandidates.sort((a, b) => {
          if (a.hops !== b.hops) return a.hops - b.hops;
          if (a.ready !== b.ready) return b.ready - a.ready;
          return a.fleet.id.localeCompare(b.fleet.id);
        });

        if (freeSmartCandidates.length > 0) {
          const picked: Array<{ fleet: Fleet; ready: number }> = [];
          let sumGear = 0;
          for (const c of freeSmartCandidates) {
            picked.push({ fleet: c.fleet, ready: c.ready });
            sumGear += c.ready;
            if (sumGear >= neededGear) break;
          }
          const tfRes = createTaskForce(
            workingPilot,
            {
              members: picked.map((p) => ({
                fleetId: p.fleet.id,
                gear: p.ready,
                whenBusy: 'now',
              })),
              targetSectorId: sectorId,
              role: 'defend',
              days: null,
              mission: 'border',
              assignedBases: [sectorId],
              assignedBy: 'auto',
            },
            { currentDay: safeDay, adminConfig }
          );
          if (tfRes.ok && tfRes.taskForce) {
            workingPilot = tfRes.pilot;
            const admCfg = sanitizeAdmiralsConfig(adminConfig?.admirals);
            const leaderName = tfRes.taskForce.leaderId
              ? (resolveAdmiralById(
                  workingPilot,
                  tfRes.taskForce.leaderId,
                  admCfg
                )?.name ?? null)
              : null;
            autoTaskForce = {
              taskForceId: tfRes.taskForce.id,
              name: tfRes.taskForce.name,
              mission: 'border',
              assignedBy: 'auto',
              list: [sectorId],
              leaderId: tfRes.taskForce.leaderId,
              leaderName,
              fleets: picked.map((p) => ({
                fleetId: p.fleet.id,
                name: p.fleet.name,
                gear: p.ready,
              })),
              totalGear: sumGear,
            };
            autoTaskForceStatus = 'created';
          } else {
            autoTaskForceStatus = 'no_free_fleet';
            noFreeFleet = true;
          }
        } else {
          autoTaskForceStatus = 'no_free_fleet';
          noFreeFleet = true;
        }
      }
    }

    // If there was no standard loan request and a task force is already assigned, do not spam a fallback item
    if (!request && autoTaskForceStatus === 'already_assigned') {
      continue;
    }

    const effPurpose = request ? request.purpose : borderHelpFallback!.purpose;
    const effMissionRef = request ? request.missionRef : borderHelpFallback!.missionRef;
    const effBaseGear = request ? request.baseGear : borderHelpFallback!.baseGear;
    const effEnemyCount = request ? request.enemyCount : borderHelpFallback!.enemyCount;
    const effDeadlineDay = request ? request.deadlineDay : borderHelpFallback!.deadlineDay;
    const effJobStartDay = request ? request.jobStartDay : borderHelpFallback!.jobStartDay;
    const effGear = request
      ? request.gear
      : autoTaskForce
        ? autoTaskForce.totalGear
        : borderHelpFallback!.need;
    const effFleetId = request
      ? request.helper.id
      : autoTaskForce?.fleets[0]?.fleetId ?? '';
    const effFleetName = request
      ? request.helper.name
      : autoTaskForce?.fleets[0]?.name ?? '';

    const baseVi = getFleetSectorDisplayName(sectorId, 'vi');
    const baseEn = getFleetSectorDisplayName(sectorId, 'en');
    const purposeVi = formatLoanPurposeLabel(effPurpose, 'vi');
    const purposeEn = formatLoanPurposeLabel(effPurpose, 'en');

    let titleVi: string;
    let titleEn: string;
    let textVi: string;
    let textEn: string;

    if (request) {
      titleVi = request.extra
        ? `${baseVi} xin chỉ huy mượn thêm ${request.gear} GEAR (${purposeVi}, đã dùng ${request.used}/${request.max}, thiếu ${request.missing})`
        : `${baseVi} xin chỉ huy mượn ${request.gear} GEAR (${purposeVi})`;
      titleEn = request.extra
        ? `${baseEn} asks commander for ${request.gear} extra GEAR (${purposeEn}, used ${request.used}/${request.max}, short ${request.missing})`
        : `${baseEn} asks commander for ${request.gear} GEAR (${purposeEn})`;
      textVi = request.extra
        ? `Hạn mức cho mượn tại ${baseVi} đã dùng hết (${request.used}/${request.max} GEAR) và phe ta còn thiếu ${request.missing} GEAR cho ${purposeVi}. Xin chỉ huy cho mượn thêm ${request.gear} GEAR từ ${request.helper.name}.`
        : `${baseVi} thiếu quân cho ${purposeVi} (phe ta tại căn cứ ${request.baseGear}, địch ~${request.enemyCount}). Đề nghị mượn ${request.gear} GEAR từ ${request.helper.name}.`;
      textEn = request.extra
        ? `Standing loan limit at ${baseEn} is fully used (${request.used}/${request.max} GEAR) and allied forces are still short ${request.missing} GEAR for ${purposeEn}. Requesting ${request.gear} extra GEAR from ${request.helper.name}.`
        : `${baseEn} is short on GEAR for ${purposeEn} (base ${request.baseGear}, enemy ~${request.enemyCount}). Requesting ${request.gear} GEAR from ${request.helper.name}.`;
    } else if (autoTaskForce) {
      titleVi = `${baseVi} gọi cứu viện biên giới — đã tự động điều đội ${autoTaskForce.name} (${autoTaskForce.totalGear} GEAR)`;
      titleEn = `${baseEn} border help call — auto-dispatched team ${autoTaskForce.name} (${autoTaskForce.totalGear} GEAR)`;
      const fleetNames = autoTaskForce.fleets.map((f) => f.name).join(', ');
      const leaderVi = autoTaskForce.leaderName
        ? `, chỉ huy đội: ${autoTaskForce.leaderName}`
        : '';
      const leaderEn = autoTaskForce.leaderName
        ? `, leader: ${autoTaskForce.leaderName}`
        : '';
      textVi = `${baseVi} thiếu quân cho ${purposeVi} (phe ta tại căn cứ ${effBaseGear}, địch ~${effEnemyCount}). Hệ thống đã tự động lập đội ${autoTaskForce.name} gồm ${fleetNames} (${autoTaskForce.totalGear} GEAR${leaderVi}) tiến tới giữ ${baseVi}.`;
      textEn = `${baseEn} needs help for ${purposeEn} (base ${effBaseGear}, enemy ~${effEnemyCount}). Auto-formed team ${autoTaskForce.name} with ${fleetNames} (${autoTaskForce.totalGear} GEAR${leaderEn}) and dispatched to guard ${baseEn}.`;
    } else {
      titleVi = `${baseVi} gọi cứu viện biên giới — không có hạm đội rảnh`;
      titleEn = `${baseEn} border help call — no free fleet available`;
      textVi = `${baseVi} thiếu ${effGear} GEAR cho ${purposeVi} (phe ta tại căn cứ ${effBaseGear}, địch ~${effEnemyCount}), nhưng hiện không có hạm đội tự động rảnh để lập đội chi viện.`;
      textEn = `${baseEn} is short ${effGear} GEAR for ${purposeEn} (base ${effBaseGear}, enemy ~${effEnemyCount}), and there is no free smart-auto fleet available to form a relief team.`;
    }

    if (request && autoTaskForce) {
      const fleetNames = autoTaskForce.fleets.map((f) => f.name).join(', ');
      textVi += ` Đã tự động lập đội ${autoTaskForce.name} (${fleetNames}, ${autoTaskForce.totalGear} GEAR) tiến tới chi viện.`;
      textEn += ` Auto-formed team ${autoTaskForce.name} (${fleetNames}, ${autoTaskForce.totalGear} GEAR) and dispatched to reinforce.`;
    } else if (request && noFreeFleet) {
      textVi += ' Không có hạm đội tự động rảnh để lập đội chi viện.';
      textEn += ' No free smart-auto fleet is available to form an auto relief team.';
    }

    const created = createInboxItem(
      workingPilot,
      {
        kind: 'cmdr_help',
        action: 'cmdr_help',
        sectorId,
        amount: effGear,
        createdDay: safeDay,
        deadlineDay: effDeadlineDay,
        councilPick: 'reject',
        risk: 'danger',
        payload: {
          sectorId,
          purpose: effPurpose,
          missionRef: effMissionRef,
          fleetId: effFleetId,
          fleetName: effFleetName,
          gear: effGear,
          baseGear: effBaseGear,
          enemyCount: effEnemyCount,
          jobStartDay: effJobStartDay,
          retryDays: helpRetryDays,
          ...(request?.extra
            ? {
                extra: true,
                used: request.used,
                max: request.max,
                missing: request.missing,
                standingFleetId: request.standingFleetId,
                standingPurpose: request.standingPurpose,
                standingMax: request.standingMax,
              }
            : {}),
          ...(isBorderBase
            ? {
                autoTaskForce,
                autoTaskForceStatus,
                noFreeFleet,
              }
            : {}),
          titleVi,
          titleEn,
          textVi,
          textEn,
        },
      },
      adminConfig?.nation
    );
    workingPilot = created.pilot;
    createdIds.push(created.item.id);
    // Keep baseLifeCfg referenced for future security extensions
    void baseLifeCfg;
  }

  return { pilot: workingPilot, createdIds };
}

/**
 * CMDR-1d2 ITEM 2 & CMDR-1f ITEM 7: Inbox handler for `'cmdr_help'` requests.
 * Standard (`!payload.extra`):
 * - `approve` / `commander_wallet`: one-job loan with `gearMax = confirmed` (`1..ready`).
 * - `partial`: sets `baseState.cmdrHelp = 'auto'` and creates a standing loan.
 * - `reject`: lends nothing and starts `helpRetryDays` cooldown.
 * Extra (`payload.extra === true`, `'auto'` base whose standing `gearMax` is full):
 * - `approve` / `commander_wallet`: one-job loan for this job only (`1..ready` not flying);
 *   standing loan `gearMax` stays unchanged.
 * - `partial`: raises the existing standing loan's `gearMax` to `editedAmount`
 *   (updates existing standing loan in place; never adds a second loan).
 * - `reject`: starts `helpRetryDays` cooldown while existing loans keep working.
 */
export function applyCmdrHelpInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, day, editedAmount } = ctx;
  const payload =
    item.payload && typeof item.payload === 'object'
      ? (item.payload as Record<string, unknown>)
      : {};
  const isExtra = payload.extra === true;
  const sectorId =
    typeof payload.sectorId === 'string' && payload.sectorId
      ? payload.sectorId
      : item.sectorId ?? '';
  const fleetId = typeof payload.fleetId === 'string' ? payload.fleetId : '';
  const rawPurpose = payload.purpose as CommanderLoanPurpose | undefined;
  const purpose: CommanderLoanPurpose =
    rawPurpose === 'defend' ||
    rawPurpose === 'mission' ||
    rawPurpose === 'pirate' ||
    rawPurpose === 'patrol' ||
    rawPurpose === 'all'
      ? rawPurpose
      : 'mission';
  const missionRef =
    typeof payload.missionRef === 'string' && payload.missionRef
      ? payload.missionRef
      : null;
  const rawRetry = Number(payload.retryDays);
  const retryDays =
    Number.isFinite(rawRetry) && rawRetry >= 0 ? Math.floor(rawRetry) : 30;
  const rawJobStart = Number(payload.jobStartDay);
  const jobStartDay =
    Number.isFinite(rawJobStart) && rawJobStart >= 0
      ? Math.floor(rawJobStart)
      : item.deadlineDay;

  const effectiveDay = Math.max(day, item.createdDay);

  if (choice === 'reject') {
    const bs = sectorId ? pilot.baseStates?.[sectorId] : undefined;
    const nextPilot: PilotAccount = bs
      ? {
          ...pilot,
          baseStates: {
            ...pilot.baseStates,
            [sectorId]: {
              ...bs,
              cmdrHelpRetryAfterDay: effectiveDay + retryDays,
            },
          },
        }
      : pilot;
    return { ok: true, pilot: nextPilot, status: 'rejected' };
  }

  // CMDR-1f ITEM 7: Extra request + 'partial' -> raise existing standing loan's gearMax in place.
  if (isExtra && choice === 'partial') {
    const standingFleetId =
      typeof payload.standingFleetId === 'string' && payload.standingFleetId
        ? payload.standingFleetId
        : fleetId;
    const rawStandingPurpose = payload.standingPurpose as
      | CommanderLoanPurpose
      | undefined;
    const existingStanding = (pilot.cmdrLoans ?? []).find(
      (l) =>
        l.sectorId === sectorId &&
        isStandingCommanderLoan(l) &&
        (l.fleetId === standingFleetId || !standingFleetId) &&
        (rawStandingPurpose ? l.purpose === rawStandingPurpose : true)
    ) ??
      (pilot.cmdrLoans ?? []).find(
        (l) => l.sectorId === sectorId && isStandingCommanderLoan(l)
      );
    if (!existingStanding) {
      return { ok: false, reason: 'not_found' };
    }
    const rawAsked = Number(payload.gear ?? item.amount ?? 1);
    const asked = Number.isFinite(rawAsked) && rawAsked >= 1 ? Math.floor(rawAsked) : 1;
    const baseMax =
      existingStanding.gearMax !== null
        ? Math.max(1, Math.floor(existingStanding.gearMax))
        : 0;
    const newMax =
      editedAmount !== undefined &&
      Number.isFinite(editedAmount) &&
      Math.floor(editedAmount) >= 1
        ? Math.floor(editedAmount)
        : Math.max(1, baseMax + asked);

    const setRes = setLoanGear(
      pilot,
      existingStanding.fleetId,
      sectorId,
      existingStanding.purpose,
      newMax,
      { standingOnly: true, currentDay: day }
    );
    if (!setRes.ok) return { ok: false, reason: 'invalid_choice' };
    return { ok: true, pilot: setRes.pilot, status: 'approved' };
  }

  const fleet = pilot.fleets?.ally?.find((f) => f.id === fleetId);
  if (!fleet || !isCommanderFleet(fleet)) {
    return { ok: false, reason: 'not_found' };
  }
  const ready = Math.max(0, Math.floor(fleet.pool.ready));
  if (ready <= 0) {
    return { ok: false, reason: 'no_ready_gear' };
  }

  let workingPilot = pilot;

  // For 'defend', if the confirmed fleet is stationed at another base, dispatch it
  // toward the raided base BEFORE creating the new defend loan (so orderMove doesn't clear it).
  if (
    purpose === 'defend' &&
    fleet.status !== 'escort' &&
    fleet.status !== 'moving' &&
    fleet.locationId !== sectorId
  ) {
    const moveRes = orderMove(workingPilot, fleet.id, sectorId, 'defend', effectiveDay);
    if (moveRes.ok) {
      workingPilot = moveRes.pilot;
    }
  }

  if (choice === 'partial') {
    // "Luôn đồng ý ở căn cứ này": mode 'auto' + standing loan ('all', untilDay null)
    const standingMax =
      editedAmount !== undefined &&
      Number.isFinite(editedAmount) &&
      Math.floor(editedAmount) >= 1
        ? Math.floor(editedAmount)
        : null;
    const bs = sectorId ? workingPilot.baseStates?.[sectorId] : undefined;
    if (bs) {
      const nextBs: BaseRuntimeState = {
        ...bs,
        cmdrHelp: 'auto',
      };
      delete nextBs.cmdrHelpRetryAfterDay;
      workingPilot = {
        ...workingPilot,
        baseStates: {
          ...workingPilot.baseStates,
          [sectorId]: nextBs,
        },
      };
    }
    const loanRes = createLoan(
      workingPilot,
      fleet.id,
      sectorId,
      'all',
      standingMax,
      { untilDay: null, missionRef: null, currentDay: day }
    );
    if (!loanRes.ok) return { ok: false, reason: 'invalid_choice' };
    return { ok: true, pilot: loanRes.pilot, status: 'approved' };
  }

  // choice === 'approve' (or 'commander_wallet'): one-job loan with confirmed count (1..ready)
  const rawAsked = Number(payload.gear ?? item.amount ?? 1);
  const asked = Number.isFinite(rawAsked) && rawAsked >= 1 ? Math.floor(rawAsked) : 1;
  const confirmed =
    editedAmount !== undefined && Number.isFinite(editedAmount)
      ? Math.max(1, Math.min(ready, Math.floor(editedAmount)))
      : Math.max(1, Math.min(ready, asked));

  const loanRes = createLoan(
    workingPilot,
    fleet.id,
    sectorId,
    purpose,
    confirmed,
    {
      untilDay: Math.max(item.deadlineDay, jobStartDay),
      missionRef,
      currentDay: day,
    }
  );
  if (!loanRes.ok) return { ok: false, reason: 'invalid_choice' };
  return { ok: true, pilot: loanRes.pilot, status: 'approved' };
}

registerInboxKindHandler('cmdr_help', applyCmdrHelpInboxHandler);

/**
 * LOAD-FIX-1 ITEM 4: Returns true when a `'cmdr_help'` inbox letter references
 * an existing Commander fleet in `pilot.fleets.ally`.
 */
export function hasValidCmdrHelpFleet(
  pilot: PilotAccount,
  item: NationInboxItem
): boolean {
  const payload =
    item.payload && typeof item.payload === 'object'
      ? (item.payload as Record<string, unknown>)
      : {};
  const fleetId = typeof payload.fleetId === 'string' ? payload.fleetId : '';
  if (!fleetId) return false;
  const fleet = pilot.fleets?.ally?.find((f) => f.id === fleetId);
  return Boolean(fleet && isCommanderFleet(fleet));
}

/**
 * LOAD-FIX-1 ITEM 4: Closes an open `'cmdr_help'` inbox letter as approved by the
 * Commander after dispatching fleets via the task force dispatch screen.
 */
export function closeCmdrHelpInboxAsApproved(
  pilot: PilotAccount,
  inboxItemId: string,
  day: number
): PilotAccount {
  const items = pilot.nationInbox?.items;
  if (!inboxItemId || !Array.isArray(items) || items.length === 0) {
    return pilot;
  }
  const idx = items.findIndex(
    (it) =>
      it.id === inboxItemId &&
      it.kind === 'cmdr_help' &&
      it.status === 'open'
  );
  if (idx === -1) {
    return pilot;
  }
  const safeDay = Number.isFinite(day) ? Math.max(0, Math.floor(day)) : 0;
  const nextItems = [...items];
  nextItems[idx] = {
    ...items[idx],
    status: 'approved',
    resolvedBy: 'commander',
    resolvedDay: safeDay,
    resolvedChoice: 'approve',
  };
  return {
    ...pilot,
    nationInbox: {
      ...pilot.nationInbox!,
      items: nextItems,
    },
  };
}



