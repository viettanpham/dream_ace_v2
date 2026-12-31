import { getCachedConfig, setCachedConfig } from '../engine/configCache';
import type {
  ItemRarity,
  RaidGearSpec,
  RaidId,
  RaidKemeteModeConfig,
  RaidModeId,
  RaidsConfig,
} from '../types/game';

export interface RaidDefinition {
  id: RaidId;
  tier: 1 | 2 | 3;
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
    tier: 1,
    nameVi: 'KEMETE',
    nameEn: 'KEMETE',
    bossNamePrefix: 'KEMETE',
    descriptionVi:
      'Chiến hạm tự hành KEMETE đang lao thẳng về hành tinh. Đột nhập qua 3 giai đoạn và phá hủy lõi trước khi va chạm.',
    descriptionEn:
      'Autonomous dreadnought KEMETE is on a collision course. Breach through 3 stages and destroy its core before impact.',
  },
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
    bossHpShieldMult: 1,
    bossAtkMult: 1,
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
    bossHpShieldMult: 2,
    bossAtkMult: 1.2,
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
    bossHpShieldMult: 2.6,
    bossAtkMult: 1.3,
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
    bossHpShieldMult: 3.4,
    bossAtkMult: 1.5,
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
  const rawModes =
    rawKemete.modes && typeof rawKemete.modes === 'object'
      ? (rawKemete.modes as Record<string, unknown>)
      : {};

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
  };

  return setCachedConfig(raidsConfigCache, raw, clean);
}
