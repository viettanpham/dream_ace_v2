import { getCachedConfig, setCachedConfig } from '../engine/configCache';
import type {
  CombatRow,
  ItemRarity,
  RaidGearSpec,
  RaidId,
  RaidKemeteModeConfig,
  RaidModeId,
  RaidsConfig,
} from '../types/game';

export interface RaidDefinition {
  id: RaidId;
  no: number;
  tier: 1 | 2 | 3;
  /** False = the card is shown but the raid has no battle yet. */
  playable: boolean;
  minLevels: Record<RaidModeId, number>;
  nameVi: string;
  nameEn: string;
  bossNamePrefix: string;
  descriptionVi: string;
  descriptionEn: string;
}

export const RAID_MODE_ORDER: readonly RaidModeId[] = [
  'de',
  'trung_binh',
  'kho',
  'dia_nguc',
] as const;

export const RAID_MODE_LABELS: Record<
  RaidModeId,
  { vi: string; en: string }
> = {
  de: { vi: 'Dễ', en: 'Easy' },
  trung_binh: { vi: 'Trung bình', en: 'Normal' },
  kho: { vi: 'Khó', en: 'Hard' },
  dia_nguc: { vi: 'Địa ngục', en: 'Hell' },
};

export const RAID_CATALOG: Record<RaidId, RaidDefinition> = {
  kemete: {
    id: 'kemete',
    no: 1,
    tier: 1,
    playable: true,
    minLevels: { de: 10, trung_binh: 25, kho: 35, dia_nguc: 45 },
    nameVi: 'KEMETE',
    nameEn: 'KEMETE',
    bossNamePrefix: 'KEMETE',
    descriptionVi:
      'Chiến hạm tự hành KEMETE đang lao thẳng về hành tinh. Đột nhập qua 3 màn và phá hủy lõi trước khi va chạm.',
    descriptionEn:
      'Autonomous dreadnought KEMETE is on a collision course. Breach through 3 stages and destroy its core before impact.',
  },
  tiamat: {
    id: 'tiamat',
    no: 2,
    tier: 1,
    playable: false,
    minLevels: { de: 10, trung_binh: 25, kho: 35, dia_nguc: 45 },
    nameVi: 'TIAMAT',
    nameEn: 'TIAMAT',
    bossNamePrefix: 'TIAMAT',
    descriptionVi:
      'Chưa có trận đánh.',
    descriptionEn:
      'No battle yet.',
  },
  apophis: {
    id: 'apophis',
    no: 3,
    tier: 2,
    playable: false,
    minLevels: { de: 30, trung_binh: 50, kho: 60, dia_nguc: 70 },
    nameVi: 'APOPHIS',
    nameEn: 'APOPHIS',
    bossNamePrefix: 'APOPHIS',
    descriptionVi:
      'Chưa có trận đánh.',
    descriptionEn:
      'No battle yet.',
  },
  surtr: {
    id: 'surtr',
    no: 4,
    tier: 2,
    playable: false,
    minLevels: { de: 35, trung_binh: 55, kho: 65, dia_nguc: 75 },
    nameVi: 'SURTR',
    nameEn: 'SURTR',
    bossNamePrefix: 'SURTR',
    descriptionVi:
      'Chưa có trận đánh.',
    descriptionEn:
      'No battle yet.',
  },
  kronos: {
    id: 'kronos',
    no: 5,
    tier: 3,
    playable: false,
    minLevels: { de: 45, trung_binh: 60, kho: 75, dia_nguc: 95 },
    nameVi: 'KRONOS',
    nameEn: 'KRONOS',
    bossNamePrefix: 'KRONOS',
    descriptionVi:
      'Chưa có trận đánh.',
    descriptionEn:
      'No battle yet.',
  },
  nihil: {
    id: 'nihil',
    no: 6,
    tier: 3,
    playable: false,
    minLevels: { de: 50, trung_binh: 65, kho: 80, dia_nguc: 100 },
    nameVi: 'NIHIL',
    nameEn: 'NIHIL',
    bossNamePrefix: 'NIHIL',
    descriptionVi:
      'Chưa có trận đánh.',
    descriptionEn:
      'No battle yet.',
  },
};

/** Raids in catalog order (no 1 to 6). */
export const RAID_ORDER: readonly RaidId[] = [
  'kemete',
  'tiamat',
  'apophis',
  'surtr',
  'kronos',
  'nihil',
] as const;

/** Battle row names used in raid log lines. */
export const RAID_ROW_LABEL_VI: Record<CombatRow, string> = {
  front: 'Tiền tuyến',
  middle: 'Trung tuyến',
  back: 'Hậu tuyến',
};

export interface RaidGearStep extends RaidGearSpec {
  /** Infinity tier I, II, III: the legendary set x 1.15 / 1.25 / 1.35. Display only, no such item exists. */
  ifTier?: 1 | 2 | 3;
}

/** Ladder of the recommended gear shown in the lobby (NPC gear keeps RAID_STANDARD_GEAR_LADDER). */
export const RAID_GEAR_STEPS: readonly RaidGearStep[] = [
  { rarity: 'common', enchant: 0 },
  { rarity: 'uncommon', enchant: 0 },
  { rarity: 'rare', enchant: 0 },
  { rarity: 'rare', enchant: 3 },
  { rarity: 'epic', enchant: 0 },
  { rarity: 'epic', enchant: 3 },
  { rarity: 'legendary', enchant: 0 },
  { rarity: 'legendary', enchant: 5 },
  { rarity: 'legendary', enchant: 5, ifTier: 1 },
  { rarity: 'legendary', enchant: 5, ifTier: 2 },
  { rarity: 'legendary', enchant: 7, ifTier: 2 },
  { rarity: 'legendary', enchant: 10, ifTier: 3 },
] as const;

export const RAID_IF_TIER_MULT: Record<1 | 2 | 3, number> = {
  1: 1.15,
  2: 1.25,
  3: 1.35,
};

export function getRaidDefinition(raidId: RaidId): RaidDefinition {
  return RAID_CATALOG[raidId] ?? RAID_CATALOG.kemete;
}

export const RAID_STANDARD_GEAR_LADDER: readonly RaidGearSpec[] = [
  { rarity: 'uncommon', enchant: 0 },
  { rarity: 'rare', enchant: 0 },
  { rarity: 'rare', enchant: 3 },
  { rarity: 'epic', enchant: 0 },
  { rarity: 'epic', enchant: 3 },
  { rarity: 'legendary', enchant: 0 },
  { rarity: 'legendary', enchant: 5 },
] as const;

const VALID_RARITIES = new Set<ItemRarity>([
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
]);

/**
 * Steps standardGear up the ladder by +1 at MK III and +2 at MK V (and above).
 */
export function resolveRaidStandardGearForMk(
  base: RaidGearSpec,
  mk: number
): RaidGearSpec {
  const safeMk = Math.max(1, Math.floor(Number.isFinite(mk) ? mk : 1));
  const stepBump = safeMk >= 5 ? 2 : safeMk >= 3 ? 1 : 0;
  if (stepBump === 0) return { ...base };
  let idx = RAID_STANDARD_GEAR_LADDER.findIndex(
    (s) => s.rarity === base.rarity && s.enchant === base.enchant
  );
  if (idx < 0) {
    idx = RAID_STANDARD_GEAR_LADDER.findIndex((s) => s.rarity === base.rarity);
  }
  if (idx < 0) idx = 0;
  const targetIdx = Math.min(
    RAID_STANDARD_GEAR_LADDER.length - 1,
    idx + stepBump
  );
  return { ...RAID_STANDARD_GEAR_LADDER[targetIdx] };
}

export function formatRaidMkRoman(mk: number): string {
  const n = Math.max(1, Math.floor(Number.isFinite(mk) ? mk : 1));
  const table: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out || 'I';
}

export const DEFAULT_RAID_KEMETE_MODES: Record<
  RaidModeId,
  RaidKemeteModeConfig
> = {
  de: {
    minLevel: 10,
    parties: 1,
    stage1Drones: 4,
    stage1Turrets: 1,
    beltPct: 10,
    stage2Drones: 3,
    stage2Snipers: 1,
    sentinels: 1,
    bossHpShieldMult: 1.5,
    bossAtkMult: 1.4,
    bossActsPerRound: 2,
    standardGear: { rarity: 'uncommon', enchant: 0 },
    gearHpMult: 2.08,
    gearAtkMult: 2.07,
    drainDrones: 2,
    drainPctEach: 5,
    dropRare: 60,
    dropEpic: 35,
    dropLegendary: 5,
  },
  trung_binh: {
    minLevel: 25,
    parties: 2,
    stage1Drones: 8,
    stage1Turrets: 2,
    beltPct: 15,
    stage2Drones: 6,
    stage2Snipers: 2,
    sentinels: 1,
    bossHpShieldMult: 3.6,
    bossAtkMult: 1.5,
    bossActsPerRound: 3,
    standardGear: { rarity: 'rare', enchant: 0 },
    gearHpMult: 1.94,
    gearAtkMult: 2.56,
    drainDrones: 3,
    drainPctEach: 4,
    dropRare: 40,
    dropEpic: 45,
    dropLegendary: 15,
  },
  kho: {
    minLevel: 35,
    parties: 3,
    stage1Drones: 12,
    stage1Turrets: 4,
    beltPct: 20,
    stage2Drones: 12,
    stage2Snipers: 4,
    sentinels: 2,
    bossHpShieldMult: 5,
    bossAtkMult: 1.75,
    bossActsPerRound: 4,
    standardGear: { rarity: 'rare', enchant: 3 },
    gearHpMult: 2.07,
    gearAtkMult: 2.53,
    drainDrones: 4,
    drainPctEach: 4,
    dropRare: 20,
    dropEpic: 55,
    dropLegendary: 25,
  },
  dia_nguc: {
    minLevel: 45,
    parties: 4,
    stage1Drones: 24,
    stage1Turrets: 8,
    beltPct: 30,
    stage2Drones: 24,
    stage2Snipers: 8,
    sentinels: 3,
    bossHpShieldMult: 7.2,
    bossAtkMult: 2,
    bossActsPerRound: 5,
    standardGear: { rarity: 'epic', enchant: 0 },
    gearHpMult: 2.09,
    gearAtkMult: 2.72,
    drainDrones: 6,
    drainPctEach: 3,
    dropRare: 0,
    dropEpic: 50,
    dropLegendary: 50,
  },
};

export const DEFAULT_RAIDS_CONFIG: RaidsConfig = {
  enabled: true,
  kemete: {
    modes: DEFAULT_RAID_KEMETE_MODES,
  },
  beltEveryRounds: 2,
  mobLevelOffset: -2,
  sentinelLevelOffset: 1,
  sentinelHpMult: 2,
  maxTry: 3,
  npcGearMinPct: 70,
  npcGearMaxPct: 125,
  npcGearFollowPct: 50,
  npcGearPerLossPct: 5,
  npcGearPer50RewardPct: 10,
  simDataPctPerLoss: 5,
  countdownRounds: 20,
  unlockWinPct: 5,
  unlockFailPct: 5,
  maxMk: 5,
  mkLevelStep: 3,
  bossDotPct: 10,
  tuneVersion: 2,
};

function cloneModeConfig(m: RaidKemeteModeConfig): RaidKemeteModeConfig {
  return {
    ...m,
    standardGear: { ...m.standardGear },
  };
}

export function cloneRaidsConfig(
  cfg: RaidsConfig = DEFAULT_RAIDS_CONFIG
): RaidsConfig {
  return {
    ...cfg,
    kemete: {
      modes: {
        de: cloneModeConfig(cfg.kemete.modes.de),
        trung_binh: cloneModeConfig(cfg.kemete.modes.trung_binh),
        kho: cloneModeConfig(cfg.kemete.modes.kho),
        dia_nguc: cloneModeConfig(cfg.kemete.modes.dia_nguc),
      },
    },
  };
}

const raidsConfigCache = new WeakMap<object, RaidsConfig>();

function clampNum(v: unknown, def: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return def;
  const c = Math.max(min, Math.min(max, v));
  return Object.is(c, -0) ? 0 : c;
}

function clampInt(v: unknown, def: number, min: number, max: number): number {
  return Math.floor(clampNum(v, def, min, max));
}

function sanitizeGearSpec(raw: unknown, def: RaidGearSpec): RaidGearSpec {
  if (!raw || typeof raw !== 'object') return { ...def };
  const rec = raw as Record<string, unknown>;
  const rarity: ItemRarity =
    typeof rec.rarity === 'string' && VALID_RARITIES.has(rec.rarity as ItemRarity)
      ? (rec.rarity as ItemRarity)
      : def.rarity;
  const enchant = clampInt(rec.enchant, def.enchant, 0, 999_999_999);
  return { rarity, enchant };
}

function sanitizeModeConfig(
  raw: unknown,
  def: RaidKemeteModeConfig
): RaidKemeteModeConfig {
  const rec =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    minLevel: clampInt(rec.minLevel, def.minLevel, 1, 999_999_999),
    parties: clampInt(rec.parties, def.parties, 1, 4),
    stage1Drones: clampInt(rec.stage1Drones, def.stage1Drones, 0, 999_999_999),
    stage1Turrets: clampInt(rec.stage1Turrets, def.stage1Turrets, 0, 999_999_999),
    beltPct: clampNum(rec.beltPct, def.beltPct, 0, 100),
    stage2Drones: clampInt(rec.stage2Drones, def.stage2Drones, 0, 999_999_999),
    stage2Snipers: clampInt(rec.stage2Snipers, def.stage2Snipers, 0, 999_999_999),
    sentinels: clampInt(rec.sentinels, def.sentinels, 1, 999_999_999),
    bossHpShieldMult: clampNum(rec.bossHpShieldMult, def.bossHpShieldMult, 0.01, 999_999_999),
    bossAtkMult: clampNum(rec.bossAtkMult, def.bossAtkMult, 0.01, 999_999_999),
    bossActsPerRound: clampInt(rec.bossActsPerRound, def.bossActsPerRound, 1, 999_999_999),
    standardGear: sanitizeGearSpec(rec.standardGear, def.standardGear),
    gearHpMult: clampNum(rec.gearHpMult, def.gearHpMult, 0.01, 999_999_999),
    gearAtkMult: clampNum(rec.gearAtkMult, def.gearAtkMult, 0.01, 999_999_999),
    drainDrones: clampInt(rec.drainDrones, def.drainDrones, 0, 999_999_999),
    drainPctEach: clampNum(rec.drainPctEach, def.drainPctEach, 0, 100),
    dropRare: clampNum(rec.dropRare, def.dropRare, 0, 100),
    dropEpic: clampNum(rec.dropEpic, def.dropEpic, 0, 100),
    dropLegendary: clampNum(rec.dropLegendary, def.dropLegendary, 0, 100),
  };
}

/** [bossHpShieldMult, bossAtkMult] shipped before RAID-1-ENGINE-B. */
const TUNE_V1_BOSS_MULTS: Record<RaidModeId, readonly [number, number]> = {
  de: [1, 1],
  trung_binh: [2, 1.2],
  kho: [2.6, 1.3],
  dia_nguc: [3.4, 1.5],
};

/** Saved configs that still hold the untouched v1 boss numbers take the new defaults; edited numbers stay. */
function upgradeTuneV1Mode(raw: unknown, mode: RaidModeId): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const rec = raw as Record<string, unknown>;
  const [hp, atk] = TUNE_V1_BOSS_MULTS[mode];
  if (rec.bossHpShieldMult !== hp || rec.bossAtkMult !== atk) return raw;
  const { bossHpShieldMult: _hp, bossAtkMult: _atk, ...rest } = rec;
  return rest;
}

export function sanitizeRaidsConfig(raw?: unknown): RaidsConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneRaidsConfig(DEFAULT_RAIDS_CONFIG);
  }
  const cached = getCachedConfig(raidsConfigCache, raw);
  if (cached) return cached;

  const rec = raw as Record<string, unknown>;
  const rawKemete =
    rec.kemete && typeof rec.kemete === 'object'
      ? (rec.kemete as Record<string, unknown>)
      : {};
  const storedModes =
    rawKemete.modes && typeof rawKemete.modes === 'object'
      ? (rawKemete.modes as Record<string, unknown>)
      : {};
  const isTuneV1 = !(typeof rec.tuneVersion === 'number' && rec.tuneVersion >= 2);
  const rawModes: Record<string, unknown> = isTuneV1
    ? Object.fromEntries(
        RAID_MODE_ORDER.map((m) => [m, upgradeTuneV1Mode(storedModes[m], m)])
      )
    : storedModes;

  const npcGearMinPct = clampNum(
    rec.npcGearMinPct,
    DEFAULT_RAIDS_CONFIG.npcGearMinPct,
    0,
    999_999_999
  );
  const npcGearMaxPct = Math.max(
    npcGearMinPct,
    clampNum(
      rec.npcGearMaxPct,
      DEFAULT_RAIDS_CONFIG.npcGearMaxPct,
      0,
      999_999_999
    )
  );

  const clean: RaidsConfig = {
    enabled:
      typeof rec.enabled === 'boolean'
        ? rec.enabled
        : DEFAULT_RAIDS_CONFIG.enabled,
    kemete: {
      modes: {
        de: sanitizeModeConfig(rawModes.de, DEFAULT_RAID_KEMETE_MODES.de),
        trung_binh: sanitizeModeConfig(
          rawModes.trung_binh,
          DEFAULT_RAID_KEMETE_MODES.trung_binh
        ),
        kho: sanitizeModeConfig(rawModes.kho, DEFAULT_RAID_KEMETE_MODES.kho),
        dia_nguc: sanitizeModeConfig(
          rawModes.dia_nguc,
          DEFAULT_RAID_KEMETE_MODES.dia_nguc
        ),
      },
    },
    beltEveryRounds: clampInt(
      rec.beltEveryRounds,
      DEFAULT_RAIDS_CONFIG.beltEveryRounds,
      1,
      999_999_999
    ),
    mobLevelOffset: clampInt(
      rec.mobLevelOffset,
      DEFAULT_RAIDS_CONFIG.mobLevelOffset,
      -999_999_999,
      999_999_999
    ),
    sentinelLevelOffset: clampInt(
      rec.sentinelLevelOffset,
      DEFAULT_RAIDS_CONFIG.sentinelLevelOffset,
      -999_999_999,
      999_999_999
    ),
    sentinelHpMult: clampNum(
      rec.sentinelHpMult,
      DEFAULT_RAIDS_CONFIG.sentinelHpMult,
      0.01,
      999_999_999
    ),
    maxTry: clampInt(rec.maxTry, DEFAULT_RAIDS_CONFIG.maxTry, 1, 999_999_999),
    npcGearMinPct,
    npcGearMaxPct,
    npcGearFollowPct: clampNum(
      rec.npcGearFollowPct,
      DEFAULT_RAIDS_CONFIG.npcGearFollowPct,
      0,
      100
    ),
    npcGearPerLossPct: clampNum(
      rec.npcGearPerLossPct,
      DEFAULT_RAIDS_CONFIG.npcGearPerLossPct,
      0,
      999_999_999
    ),
    npcGearPer50RewardPct: clampNum(
      rec.npcGearPer50RewardPct,
      DEFAULT_RAIDS_CONFIG.npcGearPer50RewardPct,
      0,
      999_999_999
    ),
    simDataPctPerLoss: clampNum(
      rec.simDataPctPerLoss,
      DEFAULT_RAIDS_CONFIG.simDataPctPerLoss,
      0,
      999_999_999
    ),
    countdownRounds: clampInt(
      rec.countdownRounds,
      DEFAULT_RAIDS_CONFIG.countdownRounds,
      1,
      999_999_999
    ),
    unlockWinPct: clampNum(
      rec.unlockWinPct,
      DEFAULT_RAIDS_CONFIG.unlockWinPct,
      0,
      100
    ),
    unlockFailPct: clampNum(
      rec.unlockFailPct,
      DEFAULT_RAIDS_CONFIG.unlockFailPct,
      0,
      100
    ),
    maxMk: clampInt(rec.maxMk, DEFAULT_RAIDS_CONFIG.maxMk, 1, 999_999_999),
    mkLevelStep: clampInt(
      rec.mkLevelStep,
      DEFAULT_RAIDS_CONFIG.mkLevelStep,
      0,
      999_999_999
    ),
    bossDotPct: clampNum(
      rec.bossDotPct,
      DEFAULT_RAIDS_CONFIG.bossDotPct,
      0,
      100
    ),
    tuneVersion: 2,
  };

  return setCachedConfig(raidsConfigCache, raw, clean);
}
