import { BALANCE_CONFIG, getMaxLevel } from '../data/balance';
import type {
  AdminConfig,
  AutoMissionFleetGroup,
  AutoMissionKind,
  BaseRuntimeState,
  CombatUnit,
  Fleet,
  FleetFaction,
  FleetLogEntry,
  FleetSupportConfig,
  GearUnit,
  PilotAccount,
} from '../types/game';
import { getFleetRecoveryAdmiralMods } from './admirals';
import type {
  AutoClashCommanderRewardInput,
  AutoClashCommanderRewardResult,
  AutoClashFleetEntry,
  AutoClashFleetSidePlan,
  FleetSupportClashProvider,
} from './baseClashes';
import { calculateBattleRewards } from './combatRewards';
import {
  appendFleetLog,
  DEFAULT_FLEET_MISSION_PCT,
  getEligibleFleetsForSector,
  getFlagshipConfig,
  getFleetSectorDisplayName,
  isCommanderFleet,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
  sanitizeFleetSupportConfig,
} from './fleets';
import {
  computeEffectiveGearRepairDays,
  computeEffectivePilotRestDays,
  recordDestroyedInPool,
  sanitizeGearRecoveryConfig,
} from './gearRecovery';
import { getSupportRepairTimePct } from './nationBuffs';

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
  if (eligible.length === 0) return EMPTY_AUTO_CLASH_FLEET_PLAN;

  const entries: AutoClashFleetEntry[] = [];
  let totalGearSent = 0;
  let nationalGearSent = 0;
  let cmdrGearSent = 0;
  let totalPower = 0;

  for (const fleet of eligible) {
    const isCmdr = isCommanderFleet(fleet);
    if (isCmdr && !cmdrCfg.switchOn) continue;

    const ready = Math.max(0, Math.floor(fleet.pool.ready));
    if (ready <= 0) continue;

    const rawPct =
      fleet.missionPct?.[column] ?? DEFAULT_FLEET_MISSION_PCT[column];
    const pct = Math.max(0, Math.min(100, Number(rawPct) || 0));
    if (pct <= 0) continue;

    const sent = Math.min(ready, Math.ceil((ready * pct) / 100));
    if (sent <= 0) continue;

    const perGear = isCmdr
      ? supportCfg.commanderPowerPerGear
      : supportCfg.powerPerGear;
    const power = sent * perGear;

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
};

// ---------------------------------------------------------------------------
// CMDR-1d ITEM 2 & ITEM 3 — Auto mission fleet help & commander lending hook
// ---------------------------------------------------------------------------

export interface CommanderLendableOffer {
  fleetId: string;
  count: number;
  source: 'posted' | 'escort';
}

export type CommanderLendableProvider = (
  pilot: PilotAccount,
  sectorId: string,
  purpose: AutoMissionKind,
  need: number,
  adminConfig?: Partial<AdminConfig> | null
) => CommanderLendableOffer[];

/**
 * CMDR-1d ITEM 3 hook: returns commander fleets that agree to lend GEAR to a base's
 * automatic mission (`patrol` / `pirate` / `mission`).
 * In CMDR-1d this ALWAYS returns `[]` — commander fleets defend raided bases (ITEM 1)
 * but never join automatic base missions yet. CMDR-1d2 fills this hook with loans.
 */
export function getCommanderLendable(
  _pilot: PilotAccount,
  _sectorId: string,
  _purpose: AutoMissionKind,
  _need: number,
  _adminConfig?: Partial<AdminConfig> | null
): CommanderLendableOffer[] {
  return [];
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
  commanderLendableFn: CommanderLendableProvider = getCommanderLendable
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

  if (faction === 'allied') {
    const offers = commanderLendableFn(
      pilot,
      sectorId,
      purpose,
      Number.MAX_SAFE_INTEGER,
      adminConfig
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
 * 2) Commander fleets & escort (via `getCommanderLendable` — empty in CMDR-1d).
 */
export function lendFleetsForAutoMission(
  pilot: PilotAccount,
  sectorId: string,
  faction: 'allied' | 'hostile',
  purpose: AutoMissionKind,
  need: number,
  currentDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  commanderLendableFn: CommanderLendableProvider = getCommanderLendable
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

  // Step 2: Commander fleets / escort via hook (returns [] in CMDR-1d)
  if (remainingNeed > 0 && faction === 'allied') {
    const offers = commanderLendableFn(
      pilot,
      sectorId,
      purpose,
      remainingNeed,
      adminConfig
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
    fleetLog: appendFleetLog(pilot.fleetLog, [logEntry], fleetsCfg.fleetLogSize),
  };

  return {
    ...share,
    pilot: nextPilot,
    logEntry,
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
    },
    adminConfig
  );

  return {
    pilot: walletRes.pilot,
    paidCr: walletRes.cmdrCr,
    paidWp: walletRes.cmdrWp,
    paidExp: walletRes.cmdrExp,
  };
}

