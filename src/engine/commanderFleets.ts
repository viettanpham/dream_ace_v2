import type {
  AdminConfig,
  BaseLifeConfig,
  CommanderFleetsConfig,
  Fleet,
  FleetLogEntry,
  FleetsConfig,
  PilotAccount,
} from '../types/game';
import {
  assignAdmiral,
  autoAssignAdmiralForFleet,
  ensurePilotAdmirals,
  resolveAdmiralById,
} from './admirals';
import {
  appendFleetLog,
  cloneCommanderFleetsConfig,
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  DEFAULT_FLEET_MISSION_PCT,
  FLEETS_MAX_NUM,
  fleetTotalGear,
  getCapitalLevelForFaction,
  getCapitalMkForFaction,
  getCapitalSectorIdForFaction,
  getCommanderFleets,
  getFlagshipConfig,
  getFleetGearCap,
  getNationalFleets,
  getRegularGearPrice,
  isCommanderFleet,
  pickUniqueFleetName,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetHireConfig,
  sanitizeFleetsConfig,
  syncCapitalFleetPoolForCapGrowth,
  type FleetActionResult,
} from './fleets';
import { sanitizeWorldTimeConfig } from './worldClock';

export {
  cloneCommanderFleetsConfig,
  DEFAULT_COMMANDER_FLEETS_CONFIG,
  getCommanderFleets,
  getFleetGearCap,
  getNationalFleets,
  isCommanderFleet,
  sanitizeCommanderFleetsConfig,
};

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

  const currentCmdrCount = getCommanderFleets(fleetsState.ally).length;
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
  if (target.status === 'moving' || target.status === 'in_battle') {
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
  debtAdded: number;
}

/**
 * CMDR-1a ITEM 6: Monthly keep cost for all commander fleet GEAR (ready + damaged).
 * - Runs once per world month crossed (`completedWorldMonths = floor(day / daysPerMonth)`).
 * - When `fleets.lastCmdrUpkeepMonth` is undefined (old saves), sets it to the CURRENT month
 *   without charging for past months.
 * - Split: `upkeepWalletPct`% from `pilot.credits`, rest from `pilot.nationFund`.
 * - Wallet short -> pay what wallet has, nation fund covers the rest, and `pilot.commanderDebt` grows by shortfall.
 * - Nation fund short -> floor at 0, nothing is disbanded.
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
      debtAdded: 0,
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
      debtAdded: 0,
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
      debtAdded: 0,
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
      debtAdded: 0,
    };
  }

  const walletSharePerMonth = Math.round(
    (perMonthCost * cmdrCfg.upkeepWalletPct) / 100
  );
  const nationSharePerMonth = Math.max(0, perMonthCost - walletSharePerMonth);
  const walletTarget = walletSharePerMonth * monthsCrossed;
  const nationBaseTarget = nationSharePerMonth * monthsCrossed;

  const currentWallet = Math.max(0, Math.floor(pilot.credits ?? 0));
  const walletPaid = Math.min(currentWallet, walletTarget);
  const walletShortfall = Math.max(0, walletTarget - walletPaid);
  const nextWallet = Math.max(0, currentWallet - walletPaid);

  const nationTarget = nationBaseTarget + walletShortfall;
  const currentNationFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  const nationPaid = Math.min(currentNationFund, nationTarget);
  const nextNationFund = Math.max(0, currentNationFund - nationTarget);

  const debtAdded = walletShortfall;
  const nextDebt = Math.max(0, Math.round(pilot.commanderDebt ?? 0)) + debtAdded;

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
      debtAdded,
      month: currentMonth,
    },
    textVi: `Duy trì ${totalGear} GEAR Hạm đội Chỉ huy: −${walletPaid.toLocaleString('vi-VN')} CR ví chỉ huy, −${nationPaid.toLocaleString('vi-VN')} CR quỹ quốc gia${debtAdded > 0 ? ` (+${debtAdded.toLocaleString('vi-VN')} CR nợ)` : ''}`,
    textEn: `Commander fleet upkeep (${totalGear} GEAR): −${walletPaid.toLocaleString('en-US')} CR wallet, −${nationPaid.toLocaleString('en-US')} CR nation fund${debtAdded > 0 ? ` (+${debtAdded.toLocaleString('en-US')} CR debt)` : ''}`,
  };

  const nextPilot: PilotAccount = {
    ...pilot,
    credits: nextWallet,
    nationFund: nextNationFund,
    ...(nextDebt > 0 ? { commanderDebt: nextDebt } : {}),
    fleets: {
      ...pilot.fleets,
      lastCmdrUpkeepMonth: currentMonth,
    },
    fleetLog: appendFleetLog(
      pilot.fleetLog,
      [logEntry],
      fleetsCfg.fleetLogSize
    ),
  };

  return {
    pilot: nextPilot,
    chargedMonths: monthsCrossed,
    totalGear,
    totalCost,
    walletPaid,
    nationPaid,
    debtAdded,
  };
}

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
