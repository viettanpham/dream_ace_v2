import { BALANCE_CONFIG } from '../data/balance';
import { EMPTY_STAT_BLOCK, STAT_KEYS } from '../data/classes';
import { PILOT_PERSONAS } from '../data/pilotPersonas';
import {
  formatRaidMkRoman,
  getRaidDefinition,
  RAID_CATALOG,
  RAID_MODE_ORDER,
  RAID_ORDER,
  type RaidGearStep,
  resolveRaidStandardGearForMk,
  sanitizeRaidsConfig,
} from '../data/raids';
import type {
  AdminConfig,
  BattleRaidState,
  BattleState,
  CombatLogEntry,
  CombatRow,
  CombatUnit,
  GearUnit,
  ItemSpecialTraits,
  MechClassId,
  PilotAccount,
  PilotRaidProgress,
  PilotRaidsState,
  RaidActiveRunState,
  RaidId,
  RaidModeId,
  RaidStageNumber,
  StatBlock,
} from '../types/game';
import { buildCombatUnit } from './combatStats';
import { getValidEnemyTargets } from './combatTargeting';
import {
  createRoundHpSnapshot,
  reconcileRemainingTurnOrder,
  sortTurnOrder,
} from './combatTurnOrder';
import {
  sumGearEquipmentStats,
  sumGearSpecialTraits,
} from './equipment';
import { getActiveModifiers } from './events';
import { assignFormationColumns } from './formation';
import { sanitizePilotActiveBuffs } from '../data/buffCards';
import { nextId } from './combatUtil';
import {
  buildKemeteBossUnit,
  buildRaidDroneUnit,
  initRaidStage1Telegraph,
  KEMETE_PHASE1_LINE,
  scaleRaidEnemyStats,
} from './raidKemete';
import {
  getRaidBonusWinStatus,
  getRaidRewardPreview,
  type RaidBonusWinStatus,
  type RaidRewardPreview,
} from './raidReward';
import {
  applyPilotBuffsToPassives,
  getGearPassiveBonuses,
} from './skills';
import { generateNpcAllocations } from './stats';
import { getRaidGearAdvice, rollRaidGearSet } from './raidGearLadder';
import { createSeededRng } from './raidRng';
import { createInitialBattleVoiceState, sanitizeVoiceConfig } from './voice';

const VALID_RAID_MODES = new Set<RaidModeId>(RAID_MODE_ORDER);

export const RAID_PARTY_TEMPLATE: ReadonlyArray<{
  classId: MechClassId;
  row: CombatRow;
}> = [
  { classId: 'siege', row: 'front' },
  { classId: 'siege', row: 'front' },
  { classId: 'striker', row: 'middle' },
  { classId: 'interceptor', row: 'middle' },
  { classId: 'striker', row: 'back' },
  { classId: 'support', row: 'back' },
] as const;

export const DEFAULT_PILOT_RAID_PROGRESS: PilotRaidProgress = {
  unlockedMk: 1,
  barPct: 0,
  simLosses: {},
  bonusClears: {},
};

export function makeRaidSimLossKey(mk: number, mode: RaidModeId): string {
  return `${Math.max(1, Math.floor(mk))}:${mode}`;
}

export { createSeededRng };

/** Seed of a run's ally roster. The lobby and startRaidRun share it, so the team shown is the team that fights. */
export function getRaidRunSeed(
  raidId: RaidId,
  mk: number,
  mode: RaidModeId,
  runsStarted: number
): number {
  let h = 0x811c9dc5;
  const key = `${raidId}|${Math.max(1, Math.floor(mk))}|${mode}|${Math.max(0, Math.floor(runsStarted))}`;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  }
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) || 1;
}

function sanitizeRaidProgress(raw: unknown): PilotRaidProgress {
  if (!raw || typeof raw !== 'object') {
    return {
      unlockedMk: 1,
      barPct: 0,
      simLosses: {},
      bonusClears: {},
    };
  }
  const rec = raw as Record<string, unknown>;
  const unlockedMk =
    typeof rec.unlockedMk === 'number' && Number.isFinite(rec.unlockedMk)
      ? Math.max(1, Math.floor(rec.unlockedMk))
      : 1;
  const barPct =
    typeof rec.barPct === 'number' && Number.isFinite(rec.barPct)
      ? Math.max(0, Math.min(100, rec.barPct))
      : 0;

  const simLosses: Record<string, number> = {};
  if (rec.simLosses && typeof rec.simLosses === 'object') {
    for (const [k, v] of Object.entries(
      rec.simLosses as Record<string, unknown>
    )) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        simLosses[k] = Math.floor(v);
      }
    }
  }

  const bonusClears: Record<string, number> = {};
  if (rec.bonusClears && typeof rec.bonusClears === 'object') {
    for (const [k, v] of Object.entries(
      rec.bonusClears as Record<string, unknown>
    )) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        bonusClears[k] = Math.floor(v);
      }
    }
  }

  let run: RaidActiveRunState | undefined;
  if (rec.run && typeof rec.run === 'object') {
    const rr = rec.run as Record<string, unknown>;
    const mode =
      typeof rr.mode === 'string' &&
      VALID_RAID_MODES.has(rr.mode as RaidModeId)
        ? (rr.mode as RaidModeId)
        : null;
    const mk =
      typeof rr.mk === 'number' && Number.isFinite(rr.mk)
        ? Math.max(1, Math.floor(rr.mk))
        : 1;
    const stageRaw =
      typeof rr.stage === 'number' && Number.isFinite(rr.stage)
        ? Math.floor(rr.stage)
        : 1;
    const stage: RaidStageNumber =
      stageRaw === 2 ? 2 : stageRaw === 3 ? 3 : 1;
    const tryNo =
      typeof rr.tryNo === 'number' && Number.isFinite(rr.tryNo)
        ? Math.max(1, Math.floor(rr.tryNo))
        : 1;
    const missionId =
      typeof rr.missionId === 'string' && rr.missionId.trim().length > 0
        ? rr.missionId.trim()
        : nextId('raid_run');
    const runSeed =
      typeof rr.runSeed === 'number' && Number.isFinite(rr.runSeed)
        ? Math.floor(rr.runSeed) >>> 0
        : 1337;
    const stageIfPaid =
      typeof rr.stageIfPaid === 'number' && Number.isFinite(rr.stageIfPaid)
        ? Math.max(0, Math.floor(rr.stageIfPaid))
        : 0;
    if (mode) {
      run = {
        mk,
        mode,
        stage,
        tryNo,
        missionId,
        runSeed,
        stageIfPaid,
      };
    }
  }

  return {
    unlockedMk,
    barPct,
    simLosses,
    ...(run ? { run } : {}),
    bonusClears,
    ...sanitizeRaidCounter(rec, 'runsStarted'),
    ...sanitizeRaidCounter(rec, 'clears'),
  };
}

function sanitizeRaidCounter(
  rec: Record<string, unknown>,
  key: 'runsStarted' | 'clears'
): Partial<PilotRaidProgress> {
  const v = rec[key];
  return typeof v === 'number' && Number.isFinite(v) && v >= 1
    ? { [key]: Math.floor(v) }
    : {};
}

/** The progress after a run ended: no open run, roster counter + 1. */
function endRaidRun(
  progress: PilotRaidProgress,
  patch: Partial<PilotRaidProgress>
): PilotRaidProgress {
  const { run: _run, ...rest } = progress;
  return {
    ...rest,
    bonusClears: progress.bonusClears ?? {},
    runsStarted: (progress.runsStarted ?? 0) + 1,
    ...patch,
  };
}

export function sanitizePilotRaids(
  raw: unknown
): PilotRaidsState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Record<string, unknown>;
  const out: PilotRaidsState = {};
  for (const id of RAID_ORDER) {
    if (rec[id] && typeof rec[id] === 'object') {
      out[id] = sanitizeRaidProgress(rec[id]);
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function getPilotRaidProgress(
  pilot: PilotAccount,
  raidId: RaidId = 'kemete'
): PilotRaidProgress {
  const existing = pilot.raids?.[raidId];
  return sanitizeRaidProgress(existing);
}

export function getDeployedGearForRaid(pilot: PilotAccount): GearUnit {
  return pilot.gears[pilot.activeGearId] ?? Object.values(pilot.gears)[0];
}

function updatePilotRaidProgress(
  pilot: PilotAccount,
  raidId: RaidId,
  nextProgress: PilotRaidProgress
): PilotAccount {
  return {
    ...pilot,
    raids: {
      ...(pilot.raids ?? {}),
      [raidId]: nextProgress,
    },
  };
}

export interface RaidCatalogRow {
  id: RaidId;
  no: number;
  tier: 1 | 2 | 3;
  playable: boolean;
  unlocked: boolean;
  /** The raid that must be cleared once first (only when locked). */
  lockedBy?: RaidId;
  topMk: number;
  barPct: number;
}

/** The raid that opens `raidId`, or null for the first raid. */
function getPreviousRaidId(raidId: RaidId): RaidId | null {
  return RAID_ORDER[RAID_ORDER.indexOf(raidId) - 1] ?? null;
}

export function isRaidUnlocked(pilot: PilotAccount, raidId: RaidId): boolean {
  const prev = getPreviousRaidId(raidId);
  return prev === null || (pilot.raids?.[prev]?.clears ?? 0) >= 1;
}

/** The 6 raid cards of Infinity Mode. */
export function getRaidCatalog(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig>
): RaidCatalogRow[] {
  const { maxMk } = sanitizeRaidsConfig(adminConfig?.raids);
  return RAID_ORDER.map((id) => {
    const def = RAID_CATALOG[id];
    const progress = getPilotRaidProgress(pilot, id);
    const unlocked = isRaidUnlocked(pilot, id);
    const prev = getPreviousRaidId(id);
    return {
      id,
      no: def.no,
      tier: def.tier,
      playable: def.playable,
      unlocked,
      ...(!unlocked && prev ? { lockedBy: prev } : {}),
      topMk: Math.min(maxMk, progress.unlockedMk),
      barPct: progress.barPct,
    };
  });
}

/** Lowest commander GEAR level of a mode (KEMETE reads the Admin config). */
function getRaidMinLevel(
  raidId: RaidId,
  mode: RaidModeId,
  adminConfig?: Partial<AdminConfig>
): number {
  return raidId === 'kemete'
    ? sanitizeRaidsConfig(adminConfig?.raids).kemete.modes[mode].minLevel
    : RAID_CATALOG[raidId].minLevels[mode];
}

export type RaidStartRejectReason =
  | 'raid_disabled'
  | 'raid_locked'
  | 'battle'
  | 'run_in_progress'
  | 'mk_locked'
  | 'level_too_low';

export type StartRaidRunResult =
  | {
      ok: true;
      pilot: PilotAccount;
      run: RaidActiveRunState;
    }
  | {
      ok: false;
      reason: RaidStartRejectReason;
      minLevel?: number;
      unlockedMk?: number;
    };

/**
 * ITEM 2 — Starts a new raid run (stage 1, tryNo 1).
 * Refuses with a clear reason if disabled, locked, active run exists, mk > unlockedMk, or deployed GEAR level < minLevel.
 */
export function startRaidRun(
  pilot: PilotAccount,
  mk: number,
  mode: RaidModeId,
  adminConfig?: Partial<AdminConfig>,
  opts?: { raidId?: RaidId; runSeed?: number }
): StartRaidRunResult {
  const raidId: RaidId = opts?.raidId ?? 'kemete';
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  if (!raidsCfg.enabled) {
    return { ok: false, reason: 'raid_disabled' };
  }
  if (!RAID_CATALOG[raidId]?.playable || !isRaidUnlocked(pilot, raidId)) {
    return { ok: false, reason: 'raid_locked' };
  }
  const progress = getPilotRaidProgress(pilot, raidId);
  if (getOpenRaidRun(pilot)) {
    return { ok: false, reason: 'run_in_progress' };
  }
  const safeMk = Math.max(1, Math.floor(Number.isFinite(mk) ? mk : 1));
  if (safeMk > progress.unlockedMk) {
    return {
      ok: false,
      reason: 'mk_locked',
      unlockedMk: progress.unlockedMk,
    };
  }
  const minLevel = getRaidMinLevel(raidId, mode, adminConfig);
  const deployedGear = getDeployedGearForRaid(pilot);
  if (!deployedGear || deployedGear.level < minLevel) {
    return { ok: false, reason: 'level_too_low', minLevel };
  }

  const runSeed =
    typeof opts?.runSeed === 'number' && Number.isFinite(opts.runSeed)
      ? (Math.floor(opts.runSeed) >>> 0) || 1
      : getRaidRunSeed(raidId, safeMk, mode, progress.runsStarted ?? 0);
  const run: RaidActiveRunState = {
    mk: safeMk,
    mode,
    stage: 1,
    tryNo: 1,
    missionId: nextId('raid_run'),
    runSeed,
    stageIfPaid: 0,
  };
  const nextProgress: PilotRaidProgress = {
    ...progress,
    run,
  };
  return {
    ok: true,
    pilot: updatePilotRaidProgress(pilot, raidId, nextProgress),
    run,
  };
}

export interface RaidStageWinResult {
  pilot: PilotAccount;
  runEnded: boolean;
  nextStage: RaidStageNumber | null;
  barDeltaPct: number;
  barAfterPct: number;
  unlockedNewMk: number | null;
  unlockNewsVi: string | null;
  unlockNewsEn: string | null;
  /** Next raid of the catalog, only when this win opened it. */
  unlockedRaidId: RaidId | null;
}

/**
 * ITEM 2 & ITEM 11 — Advances active run after a stage win.
 * Stage 1/2 -> next stage, tryNo 1.
 * Stage 3 -> ends run, resets simLosses[mk:mode] = 0, applies HIGHER CLASS bar (only dia_nguc & mk === unlockedMk).
 */
export function onStageWin(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig>,
  opts?: {
    raidId?: RaidId;
    stageIfPaid?: number;
    consumeBonusWinKey?: string | null;
  }
): RaidStageWinResult {
  const raidId: RaidId = opts?.raidId ?? 'kemete';
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const progress = getPilotRaidProgress(pilot, raidId);
  const run = progress.run;
  if (!run) {
    return {
      pilot,
      runEnded: false,
      nextStage: null,
      barDeltaPct: 0,
      barAfterPct: progress.barPct,
      unlockedNewMk: null,
      unlockNewsVi: null,
      unlockNewsEn: null,
      unlockedRaidId: null,
    };
  }

  if (run.stage < 3) {
    const nextStage = (run.stage + 1) as RaidStageNumber;
    const nextProgress: PilotRaidProgress = {
      ...progress,
      run: {
        ...run,
        stage: nextStage,
        tryNo: 1,
        stageIfPaid: opts?.stageIfPaid ?? run.stageIfPaid ?? 0,
      },
    };
    return {
      pilot: updatePilotRaidProgress(pilot, raidId, nextProgress),
      runEnded: false,
      nextStage,
      barDeltaPct: 0,
      barAfterPct: progress.barPct,
      unlockedNewMk: null,
      unlockNewsVi: null,
      unlockNewsEn: null,
      unlockedRaidId: null,
    };
  }

  // Stage 3 win -> run ends, reset simLosses of this mk:mode, increment bonusClears if used, update HIGHER CLASS bar
  const lossKey = makeRaidSimLossKey(run.mk, run.mode);
  const nextSimLosses = { ...progress.simLosses, [lossKey]: 0 };
  const nextBonusClears = { ...(progress.bonusClears ?? {}) };
  if (opts?.consumeBonusWinKey) {
    nextBonusClears[opts.consumeBonusWinKey] =
      (nextBonusClears[opts.consumeBonusWinKey] ?? 0) + 1;
  }

  let nextUnlockedMk = progress.unlockedMk;
  let nextBarPct = progress.barPct;
  let barDeltaPct = 0;
  let unlockedNewMk: number | null = null;
  let unlockNewsVi: string | null = null;
  let unlockNewsEn: string | null = null;

  if (run.mode === 'dia_nguc' && run.mk === progress.unlockedMk) {
    const rawNext = Math.min(100, progress.barPct + raidsCfg.unlockWinPct);
    barDeltaPct = Math.round((rawNext - progress.barPct) * 100) / 100;
    if (rawNext >= 100 && progress.unlockedMk < raidsCfg.maxMk) {
      nextUnlockedMk = progress.unlockedMk + 1;
      nextBarPct = 0;
      unlockedNewMk = nextUnlockedMk;
      const roman = formatRaidMkRoman(nextUnlockedMk);
      const def = getRaidDefinition(raidId);
      unlockNewsVi = `HIGHER CLASS đạt 100% — Đã mở khóa ${def.nameVi} MK-${roman}!`;
      unlockNewsEn = `HIGHER CLASS reached 100% — Unlocked ${def.nameEn} MK-${roman}!`;
    } else {
      nextBarPct = rawNext;
    }
  }

  const clearsBefore = progress.clears ?? 0;
  const nextProgress = endRaidRun(progress, {
    unlockedMk: nextUnlockedMk,
    barPct: nextBarPct,
    simLosses: nextSimLosses,
    bonusClears: nextBonusClears,
    clears: clearsBefore + 1,
  });

  return {
    pilot: updatePilotRaidProgress(pilot, raidId, nextProgress),
    runEnded: true,
    nextStage: null,
    barDeltaPct,
    barAfterPct: nextBarPct,
    unlockedNewMk,
    unlockNewsVi,
    unlockNewsEn,
    unlockedRaidId:
      clearsBefore === 0
        ? (RAID_ORDER[RAID_ORDER.indexOf(raidId) + 1] ?? null)
        : null,
  };
}

export interface RaidStageLossResult {
  pilot: PilotAccount;
  runEnded: boolean;
  missionFailed: boolean;
  nextTryNo: number | null;
  simLossesAfter: number;
  barDeltaPct: number;
  barAfterPct: number;
}

/**
 * ITEM 2 & ITEM 11 — Updates active run after a stage loss or retreat.
 * Increments simLosses[mk:mode]. If tryNo < maxTry -> retry same stage (no bar change).
 * Else MISSION FAILED -> run ends, keeps simLosses, moves HIGHER CLASS bar -unlockFailPct if dia_nguc top MK.
 */
export function onStageLoss(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig>,
  opts?: { raidId?: RaidId }
): RaidStageLossResult {
  const raidId: RaidId = opts?.raidId ?? 'kemete';
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const progress = getPilotRaidProgress(pilot, raidId);
  const run = progress.run;
  if (!run) {
    return {
      pilot,
      runEnded: false,
      missionFailed: false,
      nextTryNo: null,
      simLossesAfter: 0,
      barDeltaPct: 0,
      barAfterPct: progress.barPct,
    };
  }

  const lossKey = makeRaidSimLossKey(run.mk, run.mode);
  const simLossesAfter = (progress.simLosses[lossKey] ?? 0) + 1;
  const nextSimLosses = { ...progress.simLosses, [lossKey]: simLossesAfter };

  if (run.tryNo < raidsCfg.maxTry) {
    const nextTryNo = run.tryNo + 1;
    const nextProgress: PilotRaidProgress = {
      ...progress,
      simLosses: nextSimLosses,
      run: {
        ...run,
        tryNo: nextTryNo,
      },
    };
    return {
      pilot: updatePilotRaidProgress(pilot, raidId, nextProgress),
      runEnded: false,
      missionFailed: false,
      nextTryNo,
      simLossesAfter,
      barDeltaPct: 0,
      barAfterPct: progress.barPct,
    };
  }

  // MISSION FAILED
  let nextBarPct = progress.barPct;
  let barDeltaPct = 0;
  if (run.mode === 'dia_nguc' && run.mk === progress.unlockedMk) {
    const rawNext = Math.max(0, progress.barPct - raidsCfg.unlockFailPct);
    barDeltaPct = Math.round((rawNext - progress.barPct) * 100) / 100;
    nextBarPct = rawNext;
  }

  const nextProgress = endRaidRun(progress, {
    barPct: nextBarPct,
    simLosses: nextSimLosses,
  });

  return {
    pilot: updatePilotRaidProgress(pilot, raidId, nextProgress),
    runEnded: true,
    missionFailed: true,
    nextTryNo: null,
    simLossesAfter,
    barDeltaPct,
    barAfterPct: nextBarPct,
  };
}

/**
 * ITEM 2 & ITEM 11 — Abandoning an active raid run counts as MISSION FAILED.
 */
export function abandonRaidRun(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig>,
  opts?: { raidId?: RaidId }
): RaidStageLossResult {
  const raidId: RaidId = opts?.raidId ?? 'kemete';
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const progress = getPilotRaidProgress(pilot, raidId);
  const run = progress.run;
  if (!run) {
    return {
      pilot,
      runEnded: false,
      missionFailed: false,
      nextTryNo: null,
      simLossesAfter: 0,
      barDeltaPct: 0,
      barAfterPct: progress.barPct,
    };
  }

  const lossKey = makeRaidSimLossKey(run.mk, run.mode);
  const simLossesAfter = progress.simLosses[lossKey] ?? 0;
  let nextBarPct = progress.barPct;
  let barDeltaPct = 0;
  if (run.mode === 'dia_nguc' && run.mk === progress.unlockedMk) {
    const rawNext = Math.max(0, progress.barPct - raidsCfg.unlockFailPct);
    barDeltaPct = Math.round((rawNext - progress.barPct) * 100) / 100;
    nextBarPct = rawNext;
  }

  const nextProgress = endRaidRun(progress, { barPct: nextBarPct });

  return {
    pilot: updatePilotRaidProgress(pilot, raidId, nextProgress),
    runEnded: true,
    missionFailed: true,
    nextTryNo: null,
    simLossesAfter,
    barDeltaPct,
    barAfterPct: nextBarPct,
  };
}

// =============================================================================
// ITEM 3 — Raid Allies & NPC Equipment Generation
// =============================================================================

export interface RaidNpcAllySpec {
  slotIndex: number;
  party: number;
  name: string;
  callsign: string;
  classId: MechClassId;
  row: CombatRow;
  isPlayer: boolean;
  rolledBasePct: number;
  effectiveGearPct: number;
  equipmentBonuses: StatBlock;
  specialTraits: ItemSpecialTraits;
}

const PERSONA_KEYS = Object.keys(PILOT_PERSONAS);

function capitalizeFirst(s: string): string {
  return s.length > 0 ? s[0].toUpperCase() + s.slice(1) : s;
}

function getRaidNpcIdentity(npcIndex: number): {
  name: string;
  callsign: string;
} {
  if (npcIndex < PERSONA_KEYS.length) {
    const key = PERSONA_KEYS[npcIndex];
    const persona = PILOT_PERSONAS[key];
    return {
      name: capitalizeFirst(key),
      callsign: persona.callsign,
    };
  }
  const num = npcIndex - PERSONA_KEYS.length + 1;
  return {
    name: `Liên minh ${num}`,
    callsign: `LM-${num}`,
  };
}

function stripNonNumericTraits(tr: ItemSpecialTraits): ItemSpecialTraits {
  return {
    critBonusPct: tr.critBonusPct ?? 0,
    armorPiercePct: tr.armorPiercePct ?? 0,
    splashPct: tr.splashPct ?? 0,
    spRegenPerTurn: tr.spRegenPerTurn ?? 0,
    evasionMod: tr.evasionMod ?? 0,
    accuracyPct: tr.accuracyPct ?? 0,
    // NEVER copy longRange or detectStealth
  };
}

function generateStandardGearBonuses(
  classId: MechClassId,
  level: number,
  mk: number,
  mode: RaidModeId,
  adminConfig: Partial<AdminConfig> | undefined,
  rng: () => number
): { stats: StatBlock; traits: ItemSpecialTraits } {
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const modeCfg = raidsCfg.kemete.modes[mode];
  const spec = resolveRaidStandardGearForMk(modeCfg.standardGear, mk);
  return rollRaidGearSet(classId, level, spec, adminConfig, rng);
}

/** Strength of the commander's gear against the standard set of his own class: 1 = exactly standard, 0 = no gear. */
export function computeRaidCommanderGearRatio(params: {
  ownStats: StatBlock;
  classId: MechClassId;
  level: number;
  mk: number;
  mode: RaidModeId;
  adminConfig?: Partial<AdminConfig>;
}): number {
  const SAMPLES = 8;
  const rng = createSeededRng(0x51f15e);
  let standardSum = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const std = generateStandardGearBonuses(
      params.classId,
      params.level,
      params.mk,
      params.mode,
      params.adminConfig,
      rng
    );
    for (const k of STAT_KEYS) standardSum += Math.max(0, std.stats[k]);
  }
  let ownSum = 0;
  for (const k of STAT_KEYS) ownSum += Math.max(0, params.ownStats[k]);
  return standardSum > 0 ? ownSum / (standardSum / SAMPLES) : 1;
}

export function getRaidCreditsEventBonusPct(
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig>
): number {
  if (!adminConfig) return 0;
  const pct = getActiveModifiers('credits', 'player', {
    pilot,
    adminConfig: adminConfig as AdminConfig,
    battleKind: 'raid',
    worldDay: pilot.worldClock?.worldDay,
  }).percent;
  return Math.max(0, Number.isFinite(pct) ? pct : 0);
}

/** Gear % range of the NPC allies: config range + lost tries + active credits event. */
export function getRaidNpcGearRange(
  pilot: PilotAccount,
  simLosses: number,
  adminConfig?: Partial<AdminConfig>
): { creditsEventPct: number; bonusShift: number; range: [number, number] } {
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const creditsEventPct = getRaidCreditsEventBonusPct(pilot, adminConfig);
  const bonusShift =
    raidsCfg.npcGearPerLossPct * Math.max(0, simLosses) +
    raidsCfg.npcGearPer50RewardPct * (creditsEventPct / 50);
  return {
    creditsEventPct,
    bonusShift,
    range: [
      Math.round(raidsCfg.npcGearMinPct + bonusShift),
      Math.round(raidsCfg.npcGearMaxPct + bonusShift),
    ],
  };
}

/**
 * Generates deterministic ally roster & NPC equipment bonuses for a run seed.
 * Identical across all stages and tries of the same run (factor shifts only by simLosses / active credits event).
 */
export function buildRaidAllyRosterSpecs(params: {
  pilot: PilotAccount;
  mk: number;
  mode: RaidModeId;
  runSeed: number;
  simLosses: number;
  adminConfig?: Partial<AdminConfig>;
}): {
  roster: RaidNpcAllySpec[];
  gearRangeMinPct: number;
  gearRangeMaxPct: number;
  creditsEventPct: number;
} {
  const { pilot, mk, mode, runSeed, simLosses, adminConfig } = params;
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const modeCfg = raidsCfg.kemete.modes[mode];
  const deployedGear = getDeployedGearForRaid(pilot);
  const playerClass = deployedGear.classId;
  const playerLevel = Math.max(1, Math.floor(deployedGear.level));

  const ownStats = sumGearEquipmentStats(
    deployedGear,
    pilot.inventory,
    adminConfig,
    pilot.warehouse
  );
  const ownTraits = stripNonNumericTraits(
    sumGearSpecialTraits(
      deployedGear,
      pilot.inventory,
      adminConfig,
      pilot.warehouse
    )
  );

  const follow = Math.max(0, Math.min(1, raidsCfg.npcGearFollowPct / 100));
  const ownGearRatio = computeRaidCommanderGearRatio({
    ownStats,
    classId: playerClass,
    level: playerLevel,
    mk,
    mode,
    adminConfig,
  });
  const {
    creditsEventPct,
    bonusShift,
    range: [gearRangeMinPct, gearRangeMaxPct],
  } = getRaidNpcGearRange(pilot, simLosses, adminConfig);

  // Determine which slot in Party 1 the player replaces
  // Default: first Striker slot; if player's class is not Striker, take the slot of their own class.
  let playerParty1Slot = RAID_PARTY_TEMPLATE.findIndex(
    (t) => t.classId === playerClass
  );
  if (playerParty1Slot < 0) {
    playerParty1Slot = RAID_PARTY_TEMPLATE.findIndex(
      (t) => t.classId === 'striker'
    );
  }
  if (playerParty1Slot < 0) playerParty1Slot = 2;

  const rng = createSeededRng(runSeed);
  const roster: RaidNpcAllySpec[] = [];
  let npcCounter = 0;

  for (let party = 1; party <= modeCfg.parties; party++) {
    for (let s = 0; s < RAID_PARTY_TEMPLATE.length; s++) {
      const tpl = RAID_PARTY_TEMPLATE[s];
      const slotIndex = (party - 1) * 6 + s;
      if (party === 1 && s === playerParty1Slot) {
        roster.push({
          slotIndex,
          party,
          name: pilot.name.trim() || 'Chỉ huy',
          callsign: 'Lead-1',
          classId: playerClass,
          row: tpl.row,
          isPlayer: true,
          rolledBasePct: 100,
          effectiveGearPct: 100,
          equipmentBonuses: ownStats,
          specialTraits: ownTraits,
        });
        continue;
      }

      const idInfo = getRaidNpcIdentity(npcCounter);
      npcCounter += 1;

      const standard = generateStandardGearBonuses(
        tpl.classId,
        playerLevel,
        mk,
        mode,
        adminConfig,
        rng
      );
      const rolledBasePct =
        raidsCfg.npcGearMinPct +
        rng() * (raidsCfg.npcGearMaxPct - raidsCfg.npcGearMinPct);
      const effectiveFactorPct = rolledBasePct + bonusShift;
      const mult = effectiveFactorPct / 100;

      // The NPC keeps the gear of its OWN class. Only the strength of the commander's gear is followed.
      const gearScale = (1 - follow + ownGearRatio * follow) * mult;
      const equipmentBonuses: StatBlock = { ...EMPTY_STAT_BLOCK };
      for (const k of STAT_KEYS) {
        equipmentBonuses[k] = Math.max(
          0,
          Math.round(standard.stats[k] * gearScale)
        );
      }
      const scaleTrait = (v: number | undefined) =>
        Math.round((v ?? 0) * gearScale * 100) / 100;
      const specialTraits: ItemSpecialTraits = {
        critBonusPct: scaleTrait(standard.traits.critBonusPct),
        armorPiercePct: scaleTrait(standard.traits.armorPiercePct),
        splashPct: scaleTrait(standard.traits.splashPct),
        spRegenPerTurn: scaleTrait(standard.traits.spRegenPerTurn),
        evasionMod: scaleTrait(standard.traits.evasionMod),
        accuracyPct: scaleTrait(standard.traits.accuracyPct),
      };

      roster.push({
        slotIndex,
        party,
        name: idInfo.name,
        callsign: idInfo.callsign,
        classId: tpl.classId,
        row: tpl.row,
        isPlayer: false,
        rolledBasePct: Math.round(rolledBasePct),
        effectiveGearPct: Math.round(effectiveFactorPct),
        equipmentBonuses,
        specialTraits,
      });
    }
  }

  return {
    roster,
    gearRangeMinPct,
    gearRangeMaxPct,
    creditsEventPct,
  };
}

function applySimDataBuffToAlly(
  unit: CombatUnit,
  simDataPct: number
): CombatUnit {
  if (simDataPct <= 0) return unit;
  const mult = 1 + simDataPct / 100;
  const nextMaxHp = Math.max(1, Math.round(unit.derived.maxHp * mult));
  const nextMaxShield = Math.max(0, Math.round(unit.derived.maxShield * mult));
  const nextAtk = Math.max(1, Math.round(unit.derived.attackPower * mult));
  return {
    ...unit,
    hp: nextMaxHp,
    shield: nextMaxShield,
    derived: {
      ...unit.derived,
      maxHp: nextMaxHp,
      maxShield: nextMaxShield,
      attackPower: nextAtk,
    },
    statuses: [
      ...unit.statuses,
      {
        type: 'registry_effect',
        turnsRemaining: 99,
        isDebuff: false,
        sourceName: `Dữ Liệu Mô Phỏng +${simDataPct}%`,
        sourceSkillId: 'raid_sim_data',
        registryId: 'RAID_SIM_DATA',
        magnitude: simDataPct / 100,
      },
    ],
  };
}

// =============================================================================
// ITEM 4 — Build Stage BattleState + Stage 2 Wave 2 Spawner
// =============================================================================

export function buildRaidStageBattleState(params: {
  pilot: PilotAccount;
  raidId?: RaidId;
  adminConfig?: Partial<AdminConfig>;
  rng?: () => number;
  nowMs?: number;
}): BattleState | null {
  const raidId: RaidId = params.raidId ?? 'kemete';
  const { pilot, adminConfig } = params;
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const progress = getPilotRaidProgress(pilot, raidId);
  const run = progress.run;
  if (!run) return null;

  const modeCfg = raidsCfg.kemete.modes[run.mode];
  const deployedGear = getDeployedGearForRaid(pilot);
  const playerLevel = Math.max(1, Math.floor(deployedGear.level));
  const rng = params.rng ?? Math.random;

  const lossKey = makeRaidSimLossKey(run.mk, run.mode);
  const simLosses = progress.simLosses[lossKey] ?? 0;
  const simDataPct = simLosses * raidsCfg.simDataPctPerLoss;

  // Build allies (player + NPCs with raid gear; NO nation/base/fleet/admiral/event/weather/freelancer buffs)
  const { roster } = buildRaidAllyRosterSpecs({
    pilot,
    mk: run.mk,
    mode: run.mode,
    runSeed: run.runSeed,
    simLosses,
    adminConfig,
  });

  const playerEquipBonuses = sumGearEquipmentStats(
    deployedGear,
    pilot.inventory,
    adminConfig,
    pilot.warehouse
  );
  const playerTraits = sumGearSpecialTraits(
    deployedGear,
    pilot.inventory,
    adminConfig,
    pilot.warehouse
  );
  const basePlayerPassives = getGearPassiveBonuses(deployedGear, adminConfig);
  const activeBuffs = sanitizePilotActiveBuffs(
    pilot.activeBuffs,
    pilot.activeExpBoostBattles
  );
  const playerPassives = applyPilotBuffsToPassives(
    basePlayerPassives,
    activeBuffs,
    adminConfig
  );

  const allocRng = createSeededRng((run.runSeed ^ 0x9e3779b9) >>> 0);
  const rawAllies: CombatUnit[] = roster.map((spec) => {
    if (spec.isPlayer) {
      const pu = buildCombatUnit({
        id: 'ally_player',
        name: spec.name,
        callsign: spec.callsign,
        side: 'ally',
        row: spec.row,
        hasLongRangeWeapon: Boolean(playerTraits.longRange),
        accuracyPct: Math.min(
          BALANCE_CONFIG.maxAccuracyPct,
          Math.max(0, playerTraits.accuracyPct ?? 0)
        ),
        detectsStealth: Boolean(playerTraits.detectStealth),
        isPlayer: true,
        classId: deployedGear.classId,
        level: playerLevel,
        skillLevel: 1,
        skillLevels: { ...deployedGear.skillLevels },
        equippedSkillIds: [...deployedGear.equippedSkillBar],
        allocatedPoints: deployedGear.allocatedPoints,
        equipmentBonuses: playerEquipBonuses,
        specialTraits: playerTraits,
        passives: playerPassives,
        adminConfig,
      });
      return applySimDataBuffToAlly(
        { ...pu, raidParty: spec.party },
        simDataPct
      );
    }

    const npcUnit = buildCombatUnit({
      id: `raid_ally_${spec.slotIndex + 1}`,
      name: spec.name,
      callsign: spec.callsign,
      side: 'ally',
      row: spec.row,
      hasLongRangeWeapon: false,
      accuracyPct: Math.min(
        BALANCE_CONFIG.maxAccuracyPct,
        Math.max(0, spec.specialTraits.accuracyPct ?? 0)
      ),
      detectsStealth: false,
      isPlayer: false,
      classId: spec.classId,
      level: playerLevel,
      allocatedPoints: generateNpcAllocations(
        spec.classId,
        playerLevel,
        allocRng
      ),
      equipmentBonuses: spec.equipmentBonuses,
      specialTraits: spec.specialTraits,
      adminConfig,
    });
    return applySimDataBuffToAlly(
      {
        ...npcUnit,
        raidParty: spec.party,
        raidNpcGearPct: spec.effectiveGearPct,
      },
      simDataPct
    );
  });

  const allyUnits = assignFormationColumns(rawAllies);

  // Build enemies for current stage
  const mobLevel = Math.max(
    1,
    playerLevel +
      (run.mk - 1) * raidsCfg.mkLevelStep +
      raidsCfg.mobLevelOffset
  );
  const rawEnemies: CombatUnit[] = [];
  const openingLogs: CombatLogEntry[] = [
    {
      id: nextId('log'),
      round: 1,
      actorName: `KEMETE MK-${formatRaidMkRoman(run.mk)}`,
      tag: 'SYSTEM',
      templateKey: 'log.raidEvent',
      params: {
        text: `LAST HOPE — KEMETE MK-${formatRaidMkRoman(run.mk)} · Màn ${run.stage}/3 (Lần thử ${run.tryNo}/${raidsCfg.maxTry})`,
      },
    },
  ];

  if (run.stage === 1) {
    for (let i = 0; i < modeCfg.stage1Drones; i++) {
      rawEnemies.push(
        buildRaidDroneUnit({
          id: nextId('raid_drone'),
          name: `Drone Phòng Thủ #${i + 1}`,
          level: mobLevel,
          row: i % 2 === 0 ? 'front' : 'middle',
          raidRole: 'drone',
          mode: run.mode,
          raidsCfg,
          adminConfig,
        })
      );
    }
    for (let i = 0; i < modeCfg.stage1Turrets; i++) {
      const baseTurret = buildCombatUnit({
        id: nextId('raid_turret'),
        name:
          modeCfg.stage1Turrets > 1
            ? `Tháp Pháo Cửa Khoang #${i + 1}`
            : 'Tháp Pháo Cửa Khoang',
        callsign: `TP-${i + 1}`,
        side: 'enemy',
        row: 'back',
        isPlayer: false,
        classId: 'siege',
        archetype: 'sniper',
        isBoss: false,
        isStructure: true,
        level: mobLevel,
        allocatedPoints: generateNpcAllocations('siege', mobLevel, allocRng),
        adminConfig,
      });
      rawEnemies.push({
        ...scaleRaidEnemyStats(
          baseTurret,
          modeCfg.gearHpMult,
          modeCfg.gearAtkMult
        ),
        pinnedRearRow: true,
        raidRole: 'turret',
      });
    }
  } else if (run.stage === 2) {
    for (let i = 0; i < modeCfg.stage2Drones; i++) {
      rawEnemies.push(
        buildRaidDroneUnit({
          id: nextId('raid_drone'),
          name: `Drone Hành Lang #${i + 1}`,
          level: mobLevel,
          row: i % 2 === 0 ? 'front' : 'middle',
          raidRole: 'drone',
          mode: run.mode,
          raidsCfg,
          adminConfig,
        })
      );
    }
    for (let i = 0; i < modeCfg.stage2Snipers; i++) {
      const baseSniper = buildCombatUnit({
        id: nextId('raid_sniper'),
        name:
          modeCfg.stage2Snipers > 1
            ? `Lính Máy Bắn Tỉa #${i + 1}`
            : 'Lính Máy Bắn Tỉa',
        callsign: `BT-${i + 1}`,
        side: 'enemy',
        row: 'back',
        isPlayer: false,
        classId: 'striker',
        archetype: 'sniper',
        isBoss: false,
        level: mobLevel,
        allocatedPoints: generateNpcAllocations('striker', mobLevel, allocRng),
        adminConfig,
      });
      rawEnemies.push({
        ...scaleRaidEnemyStats(
          baseSniper,
          modeCfg.gearHpMult,
          modeCfg.gearAtkMult
        ),
        raidRole: 'sniper',
      });
    }
  } else {
    // Stage 3: KEMETE boss
    const kemete = buildKemeteBossUnit({
      mk: run.mk,
      mode: run.mode,
      playerLevel,
      adminConfig,
    });
    rawEnemies.push(kemete);
    openingLogs.push({
      id: nextId('log'),
      round: 1,
      actorName: kemete.name,
      actorSide: 'enemy',
      tag: 'SKILL',
      templateKey: 'log.raidEvent',
      params: { text: `${kemete.name}: "${KEMETE_PHASE1_LINE}"` },
    });
  }

  const enemyUnits = assignFormationColumns(rawEnemies);
  const units = [...allyUnits, ...enemyUnits];

  let raidState: BattleRaidState = {
    raidId,
    mk: run.mk,
    mode: run.mode,
    stage: run.stage,
    tryNo: run.tryNo,
    maxTry: raidsCfg.maxTry,
    missionId: run.missionId,
    parties: modeCfg.parties,
    simLosses,
    simDataPct,
    wave: 1,
    wave2Spawned: false,
    telegraph: null,
    sentinelTelegraphs: {},
    ...(run.stage === 3
      ? {
          kemetePhase: 1 as const,
          kemeteActionCount: 0,
          kemetePhaseSkillToggle: 0,
          kemeteFirewallRoundsLeft: 0,
          kemeteBrokenUntilRound: null,
          kemeteSkipNextAction: false,
          kemeteCountdown: null,
          kemeteLastLine: KEMETE_PHASE1_LINE,
        }
      : {}),
    lossReason: null,
  };

  // Stage 1 Round 1 Belt Cannon telegraph check
  if (run.stage === 1) {
    const tInit = initRaidStage1Telegraph(units, raidState, raidsCfg, rng);
    raidState = tInit.raid;
    openingLogs.push(...tInit.logs);
  }

  const turnOrder = sortTurnOrder(units);
  const placedPlayer =
    units.find((u) => u.side === 'ally' && u.isPlayer) ?? allyUnits[0];
  const initialValidEnemies = placedPlayer
    ? getValidEnemyTargets(units, placedPlayer, 'attack')
    : enemyUnits;
  const firstEnemyId = initialValidEnemies[0]?.id ?? enemyUnits[0]?.id ?? null;

  const voiceConfig = sanitizeVoiceConfig(adminConfig?.voice);
  const anchorSectorId = pilot.unlockedSectorIds[0] || 'sector_1';

  return {
    sectorId: anchorSectorId,
    kind: 'raid',
    sourceId: `raid:${raidId}:mk${run.mk}:${run.mode}:s${run.stage}`,
    deployedGearId: deployedGear.classId,
    squadSize: allyUnits.length,
    allySize: allyUnits.length,
    enemySize: enemyUnits.length,
    units,
    turnOrder,
    activeTurnIndex: 0,
    round: 1,
    turnCounter: 0,
    selectedTargetId: firstEnemyId,
    selectedAllyTargetId: placedPlayer.id,
    lastPlayerTargetId: null,
    autoStopNotice: null,
    wingmanChat: null,
    log: openingLogs,
    events: [],
    roundSnapshots: [createRoundHpSnapshot(1, units)],
    popups: [],
    fxEvents: [],
    explodedUnitIds: [],
    supplyByUnit: {},
    turnStep2Used: 0,
    turnLockedSkillIds: [],
    prestage: { active: false, appliedByUnit: {} },
    voice: createInitialBattleVoiceState(run.runSeed, voiceConfig, 'KEMETE'),
    startedAtMs: params.nowMs ?? Date.now(),
    startedAtWorldDay: pilot.worldClock?.worldDay,
    raid: raidState,
    isResolving: false,
    summary: null,
  };
}

/**
 * ITEM 4 — Spawns Stage 2 Wave 2 (SENTINEL-4 bosses) in the SAME battle when Wave 1 dies.
 * Allies keep their exact HP, shield, SP, statuses, and supply usage.
 */
export function spawnRaidStage2Wave2(
  battle: BattleState,
  pilot: PilotAccount,
  adminConfig?: Partial<AdminConfig>
): BattleState {
  const raid = battle.raid;
  if (!raid || raid.stage !== 2 || raid.wave2Spawned) return battle;

  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const modeCfg = raidsCfg.kemete.modes[raid.mode];
  const deployedGear = getDeployedGearForRaid(pilot);
  const playerLevel = Math.max(1, Math.floor(deployedGear.level));
  const sentinelLevel = Math.max(
    1,
    playerLevel +
      (raid.mk - 1) * raidsCfg.mkLevelStep +
      raidsCfg.sentinelLevelOffset
  );

  const allocRng = createSeededRng(
    ((battle.round * 2654435761) ^ sentinelLevel) >>> 0
  );
  const sentinels: CombatUnit[] = [];
  for (let i = 0; i < modeCfg.sentinels; i++) {
    const base = buildCombatUnit({
      id: nextId('raid_sentinel'),
      name: modeCfg.sentinels > 1 ? `SENTINEL-4 #${i + 1}` : 'SENTINEL-4',
      callsign: `S4-${i + 1}`,
      side: 'enemy',
      row: 'back',
      isPlayer: false,
      classId: 'siege',
      archetype: 'sniper',
      isBoss: true,
      level: sentinelLevel,
      allocatedPoints: generateNpcAllocations('siege', sentinelLevel, allocRng),
      adminConfig,
    });
    const hpBoosted: CombatUnit = {
      ...base,
      derived: {
        ...base.derived,
        maxHp: Math.max(
          1,
          Math.round(base.derived.maxHp * raidsCfg.sentinelHpMult)
        ),
      },
    };
    const finalSentinel = scaleRaidEnemyStats(
      hpBoosted,
      modeCfg.gearHpMult,
      modeCfg.gearAtkMult
    );
    sentinels.push({
      ...finalSentinel,
      raidRole: 'sentinel',
      raidDotMult: raidsCfg.bossDotPct / 100,
      raidActionCounter: 0,
      raidSentinelShieldUsed: false,
    });
  }

  const allies = battle.units.filter((u) => u.side === 'ally');
  const existingEnemies = battle.units.filter((u) => u.side === 'enemy');
  const nextEnemies = assignFormationColumns([...existingEnemies, ...sentinels]);
  const nextUnits = [...allies, ...nextEnemies];
  const nextTurnOrder = reconcileRemainingTurnOrder(
    battle.turnOrder,
    battle.activeTurnIndex,
    nextUnits
  );

  const waveLog: CombatLogEntry = {
    id: nextId('log'),
    round: battle.round,
    actorName: 'SENTINEL-4',
    actorSide: 'enemy',
    tag: 'SYSTEM',
    templateKey: 'log.raidEvent',
    params: {
      text: `Đợt 2 xuất hiện: ${sentinels.length} SENTINEL-4 tiến vào hành lang!`,
    },
  };

  return {
    ...battle,
    units: nextUnits,
    enemySize: nextEnemies.length,
    turnOrder: nextTurnOrder,
    selectedTargetId: sentinels[0]?.id ?? battle.selectedTargetId,
    raid: {
      ...raid,
      wave: 2,
      wave2Spawned: true,
    },
    log: [...battle.log, waveLog],
  };
}

// =============================================================================
// ITEM 3 & ITEM 13 — Raid Lobby View Selector
// =============================================================================

export interface RaidLobbyNpcPreview {
  party: number;
  name: string;
  callsign: string;
  classId: MechClassId;
  row: CombatRow;
  isPlayer: boolean;
  gearPct: number;
  gearBadgeVi: string;
  gearBadgeEn: string;
}

export interface RaidLobbyView {
  raidId: RaidId;
  enabled: boolean;
  mk: number;
  mkRoman: string;
  mode: RaidModeId;
  unlockedMk: number;
  maxMk: number;
  barPct: number;
  activeRun: RaidActiveRunState | null;
  canStart: boolean;
  rejectReason: RaidStartRejectReason | null;
  playerLevel: number;
  minLevel: number;
  parties: number;
  allyCount: number;
  mobLevel: number;
  sentinelLevel: number;
  bossLevel: number;
  simLosses: number;
  simDataPct: number;
  npcGearRangeMinPct: number;
  npcGearRangeMaxPct: number;
  creditsEventPct: number;
  allies: RaidLobbyNpcPreview[];
  bonusWin: RaidBonusWinStatus;
  rewardPreview: RaidRewardPreview;
  maxTry: number;
  bossActsPerRound: number;
  stage1: { drones: number; turrets: number; beltPct: number };
  stage2: { drones: number; snipers: number; sentinels: number };
  countdownRounds: number;
  /** HIGHER CLASS bar: isTop = this mk is the highest unlocked one (only Hell mode moves it). */
  bar: { isTop: boolean; winPct: number; failPct: number };
  /** An open run of another raid, or of another mk / mode of this raid. */
  otherRun: {
    raidId: RaidId;
    mk: number;
    mode: RaidModeId;
    stage: RaidStageNumber;
    tryNo: number;
  } | null;
  battleActive: boolean;
  recommendedGear: RaidGearStep;
  /** Null = weaker than a full common set. */
  commanderGear: RaidGearStep | null;
  /** Commander step minus recommended step. */
  gearStepDiff: number;
}

/** The open run of any raid (only one run can be open at a time). */
export function getOpenRaidRun(
  pilot: PilotAccount
): { raidId: RaidId; run: RaidActiveRunState } | null {
  for (const id of RAID_ORDER) {
    const run = pilot.raids?.[id]?.run;
    if (run) return { raidId: id, run };
  }
  return null;
}

export function getRaidLobbyView(
  pilot: PilotAccount,
  mk: number,
  mode: RaidModeId,
  adminConfig?: Partial<AdminConfig>,
  opts?: {
    raidId?: RaidId;
    worldMonthIndex?: number;
    battleActive?: boolean;
  }
): RaidLobbyView {
  const raidId: RaidId = opts?.raidId ?? 'kemete';
  const raidsCfg = sanitizeRaidsConfig(adminConfig?.raids);
  const progress = getPilotRaidProgress(pilot, raidId);
  const safeMk = Math.max(1, Math.floor(Number.isFinite(mk) ? mk : 1));
  const modeCfg = raidsCfg.kemete.modes[mode];
  const deployedGear = getDeployedGearForRaid(pilot);
  const playerLevel = Math.max(1, Math.floor(deployedGear?.level ?? 1));

  const minLevel = getRaidMinLevel(raidId, mode, adminConfig);
  const battleActive = opts?.battleActive === true;
  const openRun = getOpenRaidRun(pilot);

  let rejectReason: RaidStartRejectReason | null = null;
  if (!raidsCfg.enabled) rejectReason = 'raid_disabled';
  else if (!RAID_CATALOG[raidId].playable || !isRaidUnlocked(pilot, raidId))
    rejectReason = 'raid_locked';
  else if (battleActive) rejectReason = 'battle';
  else if (openRun) rejectReason = 'run_in_progress';
  else if (safeMk > progress.unlockedMk) rejectReason = 'mk_locked';
  else if (playerLevel < minLevel) rejectReason = 'level_too_low';

  const lossKey = makeRaidSimLossKey(safeMk, mode);
  const simLosses = progress.simLosses[lossKey] ?? 0;
  const simDataPct = simLosses * raidsCfg.simDataPctPerLoss;

  // The open run keeps its own seed; otherwise the seed the next run will really use
  const previewSeed =
    progress.run && progress.run.mk === safeMk && progress.run.mode === mode
      ? progress.run.runSeed
      : getRaidRunSeed(raidId, safeMk, mode, progress.runsStarted ?? 0);

  const rosterData = buildRaidAllyRosterSpecs({
    pilot,
    mk: safeMk,
    mode,
    runSeed: previewSeed,
    simLosses,
    adminConfig,
  });

  const allies: RaidLobbyNpcPreview[] = rosterData.roster.map((spec) => ({
    party: spec.party,
    name: spec.name,
    callsign: spec.callsign,
    classId: spec.classId,
    row: spec.row,
    isPlayer: spec.isPlayer,
    gearPct: spec.effectiveGearPct,
    gearBadgeVi: spec.isPlayer ? 'Chỉ huy' : `Đồ ${spec.effectiveGearPct}%`,
    gearBadgeEn: spec.isPlayer ? 'Commander' : `Gear ${spec.effectiveGearPct}%`,
  }));

  const rewardPreview = getRaidRewardPreview(raidId, safeMk, mode, {
    pilot,
    adminConfig: adminConfig as AdminConfig | undefined,
    playerLevel,
    worldMonthIndex: opts?.worldMonthIndex,
  });

  const mobLevel = Math.max(
    1,
    playerLevel + (safeMk - 1) * raidsCfg.mkLevelStep + raidsCfg.mobLevelOffset
  );
  const sentinelLevel = Math.max(
    1,
    playerLevel +
      (safeMk - 1) * raidsCfg.mkLevelStep +
      raidsCfg.sentinelLevelOffset
  );
  const bossLevel = Math.max(
    1,
    playerLevel + (safeMk - 1) * raidsCfg.mkLevelStep
  );

  return {
    raidId,
    enabled: raidsCfg.enabled,
    mk: safeMk,
    mkRoman: formatRaidMkRoman(safeMk),
    mode,
    unlockedMk: progress.unlockedMk,
    maxMk: raidsCfg.maxMk,
    barPct: progress.barPct,
    activeRun: progress.run ?? null,
    canStart: rejectReason === null,
    rejectReason,
    playerLevel,
    minLevel,
    parties: modeCfg.parties,
    allyCount: modeCfg.parties * 6,
    mobLevel,
    sentinelLevel,
    bossLevel,
    simLosses,
    simDataPct,
    npcGearRangeMinPct: rosterData.gearRangeMinPct,
    npcGearRangeMaxPct: rosterData.gearRangeMaxPct,
    creditsEventPct: rosterData.creditsEventPct,
    allies,
    bonusWin: getRaidBonusWinStatus(
      pilot,
      raidId,
      safeMk,
      mode,
      adminConfig as AdminConfig | undefined,
      opts?.worldMonthIndex
    ),
    rewardPreview,
    maxTry: raidsCfg.maxTry,
    bossActsPerRound: modeCfg.bossActsPerRound,
    stage1: {
      drones: modeCfg.stage1Drones,
      turrets: modeCfg.stage1Turrets,
      beltPct: modeCfg.beltPct,
    },
    stage2: {
      drones: modeCfg.stage2Drones,
      snipers: modeCfg.stage2Snipers,
      sentinels: modeCfg.sentinels,
    },
    countdownRounds: raidsCfg.countdownRounds,
    bar: {
      isTop: safeMk === progress.unlockedMk,
      winPct: raidsCfg.unlockWinPct,
      failPct: raidsCfg.unlockFailPct,
    },
    otherRun:
      openRun &&
      (openRun.raidId !== raidId ||
        openRun.run.mk !== safeMk ||
        openRun.run.mode !== mode)
        ? {
            raidId: openRun.raidId,
            mk: openRun.run.mk,
            mode: openRun.run.mode,
            stage: openRun.run.stage,
            tryNo: openRun.run.tryNo,
          }
        : null,
    battleActive,
    ...getRaidGearAdvice({
      standardGear: modeCfg.standardGear,
      mk: safeMk,
      classId: deployedGear?.classId ?? 'striker',
      level: playerLevel,
      ownStats: deployedGear
        ? sumGearEquipmentStats(
            deployedGear,
            pilot.inventory,
            adminConfig,
            pilot.warehouse
          )
        : { ...EMPTY_STAT_BLOCK },
      adminConfig,
    }),
  };
}
