import { getBuffCardPercent, sanitizePilotActiveBuffs } from '../data/buffCards';
import { BALANCE_CONFIG } from '../data/balance';
import { getRaidDefinition, RAID_MODE_ORDER, sanitizeRaidsConfig } from '../data/raids';
import type {
  AdminConfig,
  ConsumableItem,
  ItemInstance,
  ItemRarity,
  MechClassId,
  PilotAccount,
  RaidBonusWinsConfig,
  RaidBoxGradeId,
  RaidId,
  RaidModeId,
  RaidRewardRowConfig,
  RaidRewardsConfig,
  RaidStageNumber,
} from '../types/game';
import { grantSkillCardChest } from './cardShop';
import { calculateSingleEnemyReward } from './combatRewards';
import { getCachedConfig, setCachedConfig } from './configCache';
import { generateItemInstance } from './equipment';
import { getActiveModifiers, type EventEvalContext } from './events';
import { grantMysteryBox } from './mysteryBoxes';
import { sanitizeWorldTimeConfig } from './worldClock';

export const RAID_BOX_GRADES: readonly RaidBoxGradeId[] = [
  'thuong',
  'hiem',
  'huyen_thoai',
  'than_thoai',
] as const;

const VALID_BOX_GRADES = new Set<RaidBoxGradeId>(RAID_BOX_GRADES);

export const DEFAULT_RAID_REWARDS_CONFIG: RaidRewardsConfig = {
  currencyMult: { base: 1, step: 1.6, stepKind: 'mult', override: {} },
  ifPoints: { base: 10, step: 1.8, stepKind: 'mult', override: {} },
  boxModulePct: { base: 30, step: 10, stepKind: 'add', override: {} },
  boxCardPct: { base: 20, step: -4, stepKind: 'add', override: {} },
  boxMeritPct: { base: 8, step: -1.5, stepKind: 'add', override: {} },
  boxSkillPct: { base: 2, step: 1.8, stepKind: 'mult', override: {} },
  boxGradeByMode: {
    de: 'thuong',
    trung_binh: 'hiem',
    kho: 'huyen_thoai',
    dia_nguc: 'than_thoai',
  },
  tierCurrency: { base: 1, step: 1.5, stepKind: 'mult', override: {} },
  tierIfPoints: { base: 1, step: 1.5, stepKind: 'mult', override: {} },
  tierBoxPct: { base: 1, step: 1.25, stepKind: 'mult', override: {} },
  mkBonusCurrencyPct: 25,
  mkBonusIfPointsPct: 25,
  mkBonusBoxPct: 25,
  stageSplitPct: [10, 20, 70],
  bonusWins: {
    mult: 5,
    times: 1,
    resetMonths: 12,
  },
};

function cloneRow(row: RaidRewardRowConfig): RaidRewardRowConfig {
  return {
    base: row.base,
    step: row.step,
    stepKind: row.stepKind,
    override: row.override ? { ...row.override } : {},
  };
}

export function cloneRaidRewardsConfig(
  cfg: RaidRewardsConfig = DEFAULT_RAID_REWARDS_CONFIG
): RaidRewardsConfig {
  return {
    currencyMult: cloneRow(cfg.currencyMult),
    ifPoints: cloneRow(cfg.ifPoints),
    boxModulePct: cloneRow(cfg.boxModulePct),
    boxCardPct: cloneRow(cfg.boxCardPct),
    boxMeritPct: cloneRow(cfg.boxMeritPct),
    boxSkillPct: cloneRow(cfg.boxSkillPct),
    boxGradeByMode: { ...cfg.boxGradeByMode },
    tierCurrency: cloneRow(cfg.tierCurrency),
    tierIfPoints: cloneRow(cfg.tierIfPoints),
    tierBoxPct: cloneRow(cfg.tierBoxPct),
    mkBonusCurrencyPct: cfg.mkBonusCurrencyPct,
    mkBonusIfPointsPct: cfg.mkBonusIfPointsPct,
    mkBonusBoxPct: cfg.mkBonusBoxPct,
    stageSplitPct: [
      cfg.stageSplitPct[0],
      cfg.stageSplitPct[1],
      cfg.stageSplitPct[2],
    ],
    bonusWins: { ...cfg.bonusWins },
  };
}

const raidRewardsCache = new WeakMap<object, RaidRewardsConfig>();

function clampNum(v: unknown, def: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  const c = Math.max(min, Math.min(max, v));
  return Object.is(c, -0) ? 0 : c;
}

function clampInt(v: unknown, def: number, min: number, max: number): number {
  return Math.floor(clampNum(v, def, min, max));
}

function sanitizeRow(
  raw: unknown,
  def: RaidRewardRowConfig
): RaidRewardRowConfig {
  if (!raw || typeof raw !== 'object') return cloneRow(def);
  const rec = raw as Record<string, unknown>;
  const stepKind =
    rec.stepKind === 'mult' || rec.stepKind === 'add'
      ? rec.stepKind
      : def.stepKind;
  const base = clampNum(rec.base, def.base, 0, 999_999_999);
  const step =
    stepKind === 'mult'
      ? clampNum(rec.step, def.step, 0, 999_999_999)
      : clampNum(rec.step, def.step, -999_999_999, 999_999_999);
  const override: Partial<Record<RaidModeId, number | null>> = {};
  if (rec.override && typeof rec.override === 'object') {
    const ov = rec.override as Record<string, unknown>;
    for (const mode of RAID_MODE_ORDER) {
      const val = ov[mode];
      if (typeof val === 'number' && Number.isFinite(val)) {
        override[mode] = Math.max(0, Math.min(999_999_999, val));
      } else if (val === null) {
        override[mode] = null;
      }
    }
  }
  return { base, step, stepKind, override };
}

export function sanitizeRaidRewardsConfig(raw?: unknown): RaidRewardsConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneRaidRewardsConfig(DEFAULT_RAID_REWARDS_CONFIG);
  }
  const cached = getCachedConfig(raidRewardsCache, raw);
  if (cached) return cached;

  const rec = raw as Record<string, unknown>;
  const rawGrades =
    rec.boxGradeByMode && typeof rec.boxGradeByMode === 'object'
      ? (rec.boxGradeByMode as Record<string, unknown>)
      : {};
  const boxGradeByMode: Record<RaidModeId, RaidBoxGradeId> = {
    de: VALID_BOX_GRADES.has(rawGrades.de as RaidBoxGradeId)
      ? (rawGrades.de as RaidBoxGradeId)
      : DEFAULT_RAID_REWARDS_CONFIG.boxGradeByMode.de,
    trung_binh: VALID_BOX_GRADES.has(rawGrades.trung_binh as RaidBoxGradeId)
      ? (rawGrades.trung_binh as RaidBoxGradeId)
      : DEFAULT_RAID_REWARDS_CONFIG.boxGradeByMode.trung_binh,
    kho: VALID_BOX_GRADES.has(rawGrades.kho as RaidBoxGradeId)
      ? (rawGrades.kho as RaidBoxGradeId)
      : DEFAULT_RAID_REWARDS_CONFIG.boxGradeByMode.kho,
    dia_nguc: VALID_BOX_GRADES.has(rawGrades.dia_nguc as RaidBoxGradeId)
      ? (rawGrades.dia_nguc as RaidBoxGradeId)
      : DEFAULT_RAID_REWARDS_CONFIG.boxGradeByMode.dia_nguc,
  };

  const rawSplit = Array.isArray(rec.stageSplitPct) ? rec.stageSplitPct : [];
  const s1 = clampNum(
    rawSplit[0],
    DEFAULT_RAID_REWARDS_CONFIG.stageSplitPct[0],
    0,
    100
  );
  const s2 = clampNum(
    rawSplit[1],
    DEFAULT_RAID_REWARDS_CONFIG.stageSplitPct[1],
    0,
    100
  );
  const s3 = clampNum(
    rawSplit[2],
    DEFAULT_RAID_REWARDS_CONFIG.stageSplitPct[2],
    0,
    100
  );

  const rawBonus =
    rec.bonusWins && typeof rec.bonusWins === 'object'
      ? (rec.bonusWins as Record<string, unknown>)
      : {};
  const bonusWins: RaidBonusWinsConfig = {
    mult: clampNum(
      rawBonus.mult,
      DEFAULT_RAID_REWARDS_CONFIG.bonusWins.mult,
      1,
      999_999_999
    ),
    times: clampInt(
      rawBonus.times,
      DEFAULT_RAID_REWARDS_CONFIG.bonusWins.times,
      0,
      999_999_999
    ),
    resetMonths: clampInt(
      rawBonus.resetMonths,
      DEFAULT_RAID_REWARDS_CONFIG.bonusWins.resetMonths,
      0,
      999_999_999
    ),
  };

  const clean: RaidRewardsConfig = {
    currencyMult: sanitizeRow(
      rec.currencyMult,
      DEFAULT_RAID_REWARDS_CONFIG.currencyMult
    ),
    ifPoints: sanitizeRow(rec.ifPoints, DEFAULT_RAID_REWARDS_CONFIG.ifPoints),
    boxModulePct: sanitizeRow(
      rec.boxModulePct,
      DEFAULT_RAID_REWARDS_CONFIG.boxModulePct
    ),
    boxCardPct: sanitizeRow(
      rec.boxCardPct,
      DEFAULT_RAID_REWARDS_CONFIG.boxCardPct
    ),
    boxMeritPct: sanitizeRow(
      rec.boxMeritPct,
      DEFAULT_RAID_REWARDS_CONFIG.boxMeritPct
    ),
    boxSkillPct: sanitizeRow(
      rec.boxSkillPct,
      DEFAULT_RAID_REWARDS_CONFIG.boxSkillPct
    ),
    boxGradeByMode,
    tierCurrency: sanitizeRow(
      rec.tierCurrency,
      DEFAULT_RAID_REWARDS_CONFIG.tierCurrency
    ),
    tierIfPoints: sanitizeRow(
      rec.tierIfPoints,
      DEFAULT_RAID_REWARDS_CONFIG.tierIfPoints
    ),
    tierBoxPct: sanitizeRow(
      rec.tierBoxPct,
      DEFAULT_RAID_REWARDS_CONFIG.tierBoxPct
    ),
    mkBonusCurrencyPct: clampNum(
      rec.mkBonusCurrencyPct,
      DEFAULT_RAID_REWARDS_CONFIG.mkBonusCurrencyPct,
      0,
      999_999_999
    ),
    mkBonusIfPointsPct: clampNum(
      rec.mkBonusIfPointsPct,
      DEFAULT_RAID_REWARDS_CONFIG.mkBonusIfPointsPct,
      0,
      999_999_999
    ),
    mkBonusBoxPct: clampNum(
      rec.mkBonusBoxPct,
      DEFAULT_RAID_REWARDS_CONFIG.mkBonusBoxPct,
      0,
      999_999_999
    ),
    stageSplitPct: [s1, s2, s3],
    bonusWins,
  };

  return setCachedConfig(raidRewardsCache, raw, clean);
}

/**
 * Evaluates a reward row for mode index 0..3 (`de`, `trung_binh`, `kho`, `dia_nguc`).
 * Override takes precedence; otherwise mult = base * step^i, add = base + step * i.
 */
export function evalRaidRewardRow(
  row: RaidRewardRowConfig,
  mode: RaidModeId,
  opts?: { round?: boolean }
): number {
  const idx = Math.max(0, RAID_MODE_ORDER.indexOf(mode));
  const ov = row.override?.[mode];
  const raw =
    typeof ov === 'number' && Number.isFinite(ov)
      ? ov
      : row.stepKind === 'mult'
      ? row.base * Math.pow(row.step, idx)
      : row.base + row.step * idx;
  const clamped = Math.max(0, raw);
  return opts?.round ? Math.round(clamped) : clamped;
}

/**
 * Evaluates a raid-tier row for tier 1|2|3 (tier 1 -> index 0 -> base).
 */
export function evalRaidTierRow(
  row: RaidRewardRowConfig,
  tier: 1 | 2 | 3
): number {
  const idx = Math.max(0, Math.floor(tier) - 1);
  const raw =
    row.stepKind === 'mult'
      ? row.base * Math.pow(row.step, idx)
      : row.base + row.step * idx;
  return Math.max(0, raw);
}

export function getRaidMkBonusMult(mk: number, pctPerMk: number): number {
  const safeMk = Math.max(1, Math.floor(Number.isFinite(mk) ? mk : 1));
  const safePct = Number.isFinite(pctPerMk) ? Math.max(0, pctPerMk) : 0;
  return 1 + (safeMk - 1) * (safePct / 100);
}

export function getRaidWorldMonthIndex(
  pilot?: PilotAccount | null,
  adminConfig?: AdminConfig | null
): number {
  if (!pilot) return 0;
  const clockCfg = sanitizeWorldTimeConfig(adminConfig?.worldTime);
  const dpm = Math.max(1, clockCfg.daysPerMonth);
  const fromClock =
    pilot.worldClock && typeof pilot.worldClock.worldDay === 'number'
      ? Math.floor(Math.max(0, pilot.worldClock.worldDay) / dpm)
      : 0;
  const fromMonth = Math.max(0, Math.floor((pilot.campaignMonth ?? 1) - 1));
  return Math.max(fromClock, fromMonth);
}

export function makeRaidBonusClearKey(
  mk: number,
  mode: RaidModeId,
  period: number
): string {
  return `${Math.max(1, Math.floor(mk))}:${mode}:p${Math.max(0, Math.floor(period))}`;
}

export interface RaidBonusWinStatus {
  period: number;
  key: string;
  usedInPeriod: number;
  maxTimes: number;
  winsLeft: number;
  monthsUntilReset: number | null;
  mult: number;
  activeMult: number;
}

export function getRaidBonusWinStatus(
  pilot: PilotAccount | null | undefined,
  raidId: RaidId,
  mk: number,
  mode: RaidModeId,
  adminConfig?: AdminConfig | null,
  worldMonthIndexOverride?: number
): RaidBonusWinStatus {
  const cfg = sanitizeRaidRewardsConfig(adminConfig?.raidRewards);
  const { mult, times, resetMonths } = cfg.bonusWins;
  const monthIndex =
    typeof worldMonthIndexOverride === 'number' &&
    Number.isFinite(worldMonthIndexOverride)
      ? Math.max(0, Math.floor(worldMonthIndexOverride))
      : getRaidWorldMonthIndex(pilot, adminConfig);
  const period =
    resetMonths > 0 ? Math.floor(monthIndex / resetMonths) : 0;
  const monthsUntilReset =
    resetMonths > 0
      ? Math.max(1, (period + 1) * resetMonths - monthIndex)
      : null;
  const key = makeRaidBonusClearKey(mk, mode, period);
  const progress = pilot?.raids?.[raidId];
  const usedInPeriod = Math.max(
    0,
    Math.floor(progress?.bonusClears?.[key] ?? 0)
  );
  const winsLeft = Math.max(0, times - usedInPeriod);
  const activeMult = winsLeft > 0 ? mult : 1;
  return {
    period,
    key,
    usedInPeriod,
    maxTimes: times,
    winsLeft,
    monthsUntilReset,
    mult,
    activeMult,
  };
}

export interface RaidAdditiveEventCardBonuses {
  expPct: number;
  creditsPct: number;
  wpPct: number;
  ifPointsPct: number;
  raidBoxRatePct: number;
}

export function getRaidAdditiveEventCardBonuses(
  pilot?: PilotAccount | null,
  adminConfig?: AdminConfig | null,
  opts?: { nowMs?: number; worldDay?: number }
): RaidAdditiveEventCardBonuses {
  if (!adminConfig) {
    return {
      expPct: 0,
      creditsPct: 0,
      wpPct: 0,
      ifPointsPct: 0,
      raidBoxRatePct: 0,
    };
  }
  const eventCtx: EventEvalContext = {
    pilot: pilot ?? undefined,
    adminConfig,
    battleKind: 'raid',
    nowMs: opts?.nowMs,
    worldDay: opts?.worldDay ?? pilot?.worldClock?.worldDay,
  };
  const activeBuffs = pilot
    ? sanitizePilotActiveBuffs(pilot.activeBuffs, pilot.activeExpBoostBattles)
    : {};
  const expCardPct =
    activeBuffs.exp && activeBuffs.exp.battles > 0
      ? getBuffCardPercent('exp', activeBuffs.exp.tier, adminConfig)
      : 0;

  return {
    expPct: getActiveModifiers('exp', 'player', eventCtx).percent + expCardPct,
    creditsPct: getActiveModifiers('credits', 'player', eventCtx).percent,
    wpPct: getActiveModifiers('wp', 'player', eventCtx).percent,
    ifPointsPct: getActiveModifiers('ifPoints', 'player', eventCtx).percent,
    raidBoxRatePct: getActiveModifiers('raidBoxRate', 'player', eventCtx).percent,
  };
}

export function getRaidBoxIdsForGrade(grade: RaidBoxGradeId): {
  supplyBoxId: string;
  moduleBoxId: string;
  cardBoxId: string;
  meritBoxId: string;
} {
  const moduleGrade: RaidBoxGradeId = grade === 'thuong' ? 'hiem' : grade;
  return {
    supplyBoxId: `hom_vat_tu_bi_an_${grade}`,
    moduleBoxId: `hom_module_bi_an_${moduleGrade}`,
    cardBoxId: `hom_the_bi_an_${grade}`,
    meritBoxId: `hom_the_chien_cong_bi_an_${grade}`,
  };
}

export interface RaidRewardPreview {
  raidId: RaidId;
  tier: 1 | 2 | 3;
  mk: number;
  mode: RaidModeId;
  bossLevel: number;
  currencyMult: number;
  tierCurrencyMult: number;
  mkCurrencyMult: number;
  stage3Exp: number;
  stage3Credits: number;
  stage3WarPoints: number;
  baseRunIfPoints: number;
  bonusRunIfPoints: number;
  stageIfPoints: [number, number, number];
  bonusWin: RaidBonusWinStatus;
  boxGrade: RaidBoxGradeId;
  boxIds: {
    supplyBoxId: string;
    moduleBoxId: string;
    cardBoxId: string;
    meritBoxId: string;
  };
  supplyBoxQty: number;
  boxModulePct: number;
  boxCardPct: number;
  boxMeritPct: number;
  boxSkillPct: number;
  equipmentDropWeights: {
    rare: number;
    epic: number;
    legendary: number;
  };
  additivePct: RaidAdditiveEventCardBonuses;
}

export function getRaidRewardPreview(
  raidId: RaidId,
  mk: number,
  mode: RaidModeId,
  opts?: {
    pilot?: PilotAccount | null;
    adminConfig?: AdminConfig | null;
    playerLevel?: number;
    worldMonthIndex?: number;
    nowMs?: number;
    worldDay?: number;
  }
): RaidRewardPreview {
  const raidDef = getRaidDefinition(raidId);
  const raidsCfg = sanitizeRaidsConfig(opts?.adminConfig?.raids);
  const rewardsCfg = sanitizeRaidRewardsConfig(opts?.adminConfig?.raidRewards);
  const modeCfg = raidsCfg.kemete.modes[mode];
  const safeMk = Math.max(1, Math.floor(Number.isFinite(mk) ? mk : 1));

  const deployedGear = opts?.pilot
    ? opts.pilot.gears[opts.pilot.activeGearId] ??
      Object.values(opts.pilot.gears)[0]
    : undefined;
  const playerLevel = Math.max(
    1,
    Math.floor(
      opts?.playerLevel ?? deployedGear?.level ?? modeCfg.minLevel
    )
  );
  const bossLevel = Math.max(
    1,
    playerLevel + (safeMk - 1) * raidsCfg.mkLevelStep
  );

  const bonusWin = getRaidBonusWinStatus(
    opts?.pilot,
    raidId,
    safeMk,
    mode,
    opts?.adminConfig,
    opts?.worldMonthIndex
  );
  const additivePct = getRaidAdditiveEventCardBonuses(
    opts?.pilot,
    opts?.adminConfig,
    { nowMs: opts?.nowMs, worldDay: opts?.worldDay }
  );

  const currencyMode = evalRaidRewardRow(rewardsCfg.currencyMult, mode);
  const tierCurrency = evalRaidTierRow(rewardsCfg.tierCurrency, raidDef.tier);
  const mkCurrency = getRaidMkBonusMult(safeMk, rewardsCfg.mkBonusCurrencyPct);

  const baseBoss = calculateSingleEnemyReward(bossLevel, true);
  const rewardMult =
    opts?.adminConfig?.rewardMultiplier ?? BALANCE_CONFIG.rewardMultDefault;

  const currencyCombined = currencyMode * tierCurrency * mkCurrency;
  const stage3Exp = Math.max(
    0,
    Math.round(
      baseBoss.exp *
        3 *
        rewardMult *
        currencyCombined *
        Math.max(0, 1 + additivePct.expPct / 100)
    )
  );
  const stage3Credits = Math.max(
    0,
    Math.round(
      baseBoss.credits *
        3 *
        rewardMult *
        currencyCombined *
        Math.max(0, 1 + additivePct.creditsPct / 100)
    )
  );
  const stage3WarPoints = Math.max(
    0,
    Math.round(
      baseBoss.warPoints *
        3 *
        currencyCombined *
        Math.max(0, 1 + additivePct.wpPct / 100)
    )
  );

  const ifMode = evalRaidRewardRow(rewardsCfg.ifPoints, mode, { round: true });
  const tierIf = evalRaidTierRow(rewardsCfg.tierIfPoints, raidDef.tier);
  const mkIf = getRaidMkBonusMult(safeMk, rewardsCfg.mkBonusIfPointsPct);
  const ifEventMult = Math.max(0, 1 + additivePct.ifPointsPct / 100);

  const baseRunIfPoints = Math.max(
    0,
    Math.round(ifMode * tierIf * mkIf * ifEventMult)
  );
  const bonusRunIfPoints = Math.max(
    0,
    Math.round(ifMode * tierIf * mkIf * bonusWin.activeMult * ifEventMult)
  );

  const [sp1, sp2] = rewardsCfg.stageSplitPct;
  const s1 = Math.round((baseRunIfPoints * sp1) / 100);
  const s2 = Math.round((baseRunIfPoints * sp2) / 100);
  const s3 = Math.max(0, baseRunIfPoints - s1 - s2);

  const tierBox = evalRaidTierRow(rewardsCfg.tierBoxPct, raidDef.tier);
  const mkBox = getRaidMkBonusMult(safeMk, rewardsCfg.mkBonusBoxPct);
  const boxMult =
    tierBox * mkBox * Math.max(0, 1 + additivePct.raidBoxRatePct / 100);

  const boxGrade = rewardsCfg.boxGradeByMode[mode];
  const boxIds = getRaidBoxIdsForGrade(boxGrade);

  return {
    raidId,
    tier: raidDef.tier,
    mk: safeMk,
    mode,
    bossLevel,
    currencyMult: currencyMode,
    tierCurrencyMult: tierCurrency,
    mkCurrencyMult: mkCurrency,
    stage3Exp,
    stage3Credits,
    stage3WarPoints,
    baseRunIfPoints,
    bonusRunIfPoints,
    stageIfPoints: [s1, s2, s3],
    bonusWin,
    boxGrade,
    boxIds,
    supplyBoxQty: 1,
    boxModulePct:
      Math.round(evalRaidRewardRow(rewardsCfg.boxModulePct, mode) * boxMult * 100) /
      100,
    boxCardPct:
      Math.round(evalRaidRewardRow(rewardsCfg.boxCardPct, mode) * boxMult * 100) /
      100,
    boxMeritPct:
      Math.round(evalRaidRewardRow(rewardsCfg.boxMeritPct, mode) * boxMult * 100) /
      100,
    boxSkillPct:
      Math.round(evalRaidRewardRow(rewardsCfg.boxSkillPct, mode) * boxMult * 100) /
      100,
    equipmentDropWeights: {
      rare: modeCfg.dropRare,
      epic: modeCfg.dropEpic,
      legendary: modeCfg.dropLegendary,
    },
    additivePct,
  };
}

export function computeStageIfPointsPayout(
  preview: RaidRewardPreview,
  stage: RaidStageNumber,
  alreadyPaidInRun: number
): {
  ifPointsGained: number;
  bonusWinApplied: boolean;
  bonusWinMult: number;
  nextStageIfPaid: number;
} {
  const paid = Math.max(0, Math.floor(alreadyPaidInRun));
  if (stage === 1) {
    const gain = preview.stageIfPoints[0];
    return {
      ifPointsGained: gain,
      bonusWinApplied: false,
      bonusWinMult: 1,
      nextStageIfPaid: paid + gain,
    };
  }
  if (stage === 2) {
    const gain = preview.stageIfPoints[1];
    return {
      ifPointsGained: gain,
      bonusWinApplied: false,
      bonusWinMult: 1,
      nextStageIfPaid: paid + gain,
    };
  }
  // Stage 3: pay remaining share of WHOLE run (with bonusWin mult if wins left)
  const bonusWinApplied =
    preview.bonusWin.winsLeft > 0 && preview.bonusWin.activeMult > 1;
  const totalTarget = bonusWinApplied
    ? preview.bonusRunIfPoints
    : preview.baseRunIfPoints;
  const gain = Math.max(0, totalTarget - paid);
  return {
    ifPointsGained: gain,
    bonusWinApplied,
    bonusWinMult: bonusWinApplied ? preview.bonusWin.activeMult : 1,
    nextStageIfPaid: paid + gain,
  };
}

export function rollChanceToCount(pct: number, rng: () => number): number {
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  const guaranteed = Math.floor(pct / 100);
  const remainder = pct - guaranteed * 100;
  const extra = remainder > 0 && rng() * 100 < remainder ? 1 : 0;
  return guaranteed + extra;
}

export function rollRaidEquipmentRarity(
  weights: { rare: number; epic: number; legendary: number },
  rng: () => number
): ItemRarity {
  const r = Math.max(0, weights.rare);
  const e = Math.max(0, weights.epic);
  const l = Math.max(0, weights.legendary);
  const total = r + e + l;
  if (total <= 0) return 'rare';
  const roll = rng() * total;
  if (roll < r) return 'rare';
  if (roll < r + e) return 'epic';
  return 'legendary';
}

export interface RaidStage3DropsResult {
  equipmentDrop: ItemInstance;
  consumables: ConsumableItem[];
  boxesGranted: Array<{ id: string; qty: number }>;
  skillChestsGranted: { active: number; passive: number };
}

export function rollRaidStage3Drops(
  preview: RaidRewardPreview,
  currentConsumables: readonly ConsumableItem[],
  opts: {
    playerLevel: number;
    playerClassId?: MechClassId;
    adminConfig?: AdminConfig | null;
    rng?: () => number;
  }
): RaidStage3DropsResult {
  const rng = opts.rng ?? Math.random;
  const rarity = rollRaidEquipmentRarity(preview.equipmentDropWeights, rng);
  const equipmentDrop = generateItemInstance(
    {
      rarity,
      requiredLevel: Math.max(1, Math.floor(opts.playerLevel)),
      classRestriction: opts.playerClassId ?? null,
      itemLevels: opts.adminConfig?.itemLevels,
      isNew: true,
      obtainedAt: Date.now(),
    },
    rng
  );

  let nextConsumables = [...currentConsumables];
  const boxesGranted: Array<{ id: string; qty: number }> = [];

  const grantBox = (boxId: string, qty: number) => {
    if (qty <= 0) return;
    const res = grantMysteryBox(nextConsumables, boxId, qty);
    nextConsumables = res.consumables;
    if (res.added > 0) {
      boxesGranted.push({ id: boxId, qty: res.added });
    }
  };

  // Always 1 supply box
  grantBox(preview.boxIds.supplyBoxId, preview.supplyBoxQty);

  const moduleQty = rollChanceToCount(preview.boxModulePct, rng);
  grantBox(preview.boxIds.moduleBoxId, moduleQty);

  const cardQty = rollChanceToCount(preview.boxCardPct, rng);
  grantBox(preview.boxIds.cardBoxId, cardQty);

  const meritQty = rollChanceToCount(preview.boxMeritPct, rng);
  grantBox(preview.boxIds.meritBoxId, meritQty);

  const skillQty = rollChanceToCount(preview.boxSkillPct, rng);
  let activeChests = 0;
  let passiveChests = 0;
  for (let i = 0; i < skillQty; i++) {
    const kind = rng() < 0.5 ? 'active' : 'passive';
    nextConsumables = grantSkillCardChest(nextConsumables, kind, 1);
    if (kind === 'active') activeChests += 1;
    else passiveChests += 1;
  }

  return {
    equipmentDrop,
    consumables: nextConsumables,
    boxesGranted,
    skillChestsGranted: { active: activeChests, passive: passiveChests },
  };
}
