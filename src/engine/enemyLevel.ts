import { getMaxLevel } from '../data/balance';
import { getMapNodeById } from '../data/maps';
import type {
  BattleKind,
  CombatUnit,
  EnemyLevelConfig,
  EnemyLevelRange,
  EnemyLevelRangeKind,
  PilotAccount,
} from '../types/game';
import { getBaseMk } from './baseTypes';
import { isPirateIncidentId } from './pirates';

export const ENEMY_LEVEL_RANGE_KINDS: readonly EnemyLevelRangeKind[] = [
  'patrol',
  'pirate',
  'assault',
  'defend',
  'boss',
];

export const MIN_ENEMY_LEVEL_OFFSET = -20;
export const MAX_ENEMY_LEVEL_OFFSET = 50;
export const MIN_ENEMY_LEVEL_PEAK_CHANCE_PCT = 0;
export const MAX_ENEMY_LEVEL_PEAK_CHANCE_PCT = 100;
export const MIN_ENEMY_LEVEL_CAP_OVER_MAX = -20;
export const MAX_ENEMY_LEVEL_CAP_OVER_MAX = 50;
export const MIN_ENEMY_LEVEL_CAP_OVER_ANCHOR = 0;
export const MAX_ENEMY_LEVEL_CAP_OVER_ANCHOR = 999999999;
export const MIN_MK_LEVEL_OFFSET = -999999999;
export const MAX_MK_LEVEL_OFFSET = 999999999;
export const DEFAULT_MK_OFFSET_BY_MK: readonly number[] = [0, 1, 2, 3];

export const DEFAULT_ENEMY_LEVEL_CONFIG: EnemyLevelConfig = {
  ranges: {
    patrol: { min: -5, max: 2, peak: 2 },
    pirate: { min: -3, max: 4, peak: 4 },
    assault: { min: 0, max: 5, peak: 8 },
    defend: { min: -3, max: 5, peak: 7 },
    boss: { min: 5, max: 10, peak: 12 },
  },
  peakChancePct: 10,
  enemyLevelCapOverMax: 10,
  capOverAnchor: 10,
  mkOffsetByMk: [...DEFAULT_MK_OFFSET_BY_MK],
};

function clampInt(
  raw: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

function sanitizeMkOffsetByMk(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [...DEFAULT_MK_OFFSET_BY_MK];
  }
  const len = Math.max(DEFAULT_MK_OFFSET_BY_MK.length, raw.length);
  const out: number[] = [];
  for (let i = 0; i < len; i++) {
    const fallback =
      DEFAULT_MK_OFFSET_BY_MK[
        Math.min(i, DEFAULT_MK_OFFSET_BY_MK.length - 1)
      ] ?? 0;
    out.push(
      clampInt(raw[i], MIN_MK_LEVEL_OFFSET, MAX_MK_LEVEL_OFFSET, fallback)
    );
  }
  return out;
}

function sanitizeRange(
  raw: unknown,
  fallback: EnemyLevelRange
): EnemyLevelRange {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<EnemyLevelRange>)
      : null;
  const min = clampInt(
    obj?.min,
    MIN_ENEMY_LEVEL_OFFSET,
    MAX_ENEMY_LEVEL_OFFSET,
    fallback.min
  );
  const max = Math.max(
    min,
    clampInt(
      obj?.max,
      MIN_ENEMY_LEVEL_OFFSET,
      MAX_ENEMY_LEVEL_OFFSET,
      fallback.max
    )
  );
  const peak = clampInt(
    obj?.peak,
    MIN_ENEMY_LEVEL_OFFSET,
    MAX_ENEMY_LEVEL_OFFSET,
    fallback.peak
  );
  return { min, max, peak };
}

export function cloneEnemyLevelConfig(
  cfg: EnemyLevelConfig
): EnemyLevelConfig {
  return {
    ranges: {
      patrol: { ...cfg.ranges.patrol },
      pirate: { ...cfg.ranges.pirate },
      assault: { ...cfg.ranges.assault },
      defend: { ...cfg.ranges.defend },
      boss: { ...cfg.ranges.boss },
    },
    peakChancePct: cfg.peakChancePct,
    enemyLevelCapOverMax: cfg.enemyLevelCapOverMax,
    capOverAnchor: cfg.capOverAnchor,
    mkOffsetByMk: [...cfg.mkOffsetByMk],
    ...(cfg.rangesV2Applied !== undefined
      ? { rangesV2Applied: cfg.rangesV2Applied }
      : {}),
  };
}

export function sanitizeEnemyLevelConfig(raw?: unknown): EnemyLevelConfig {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Partial<EnemyLevelConfig>)
      : null;
  const rawRanges =
    obj?.ranges && typeof obj.ranges === 'object' && !Array.isArray(obj.ranges)
      ? (obj.ranges as Partial<Record<EnemyLevelRangeKind, unknown>>)
      : null;

  return {
    ranges: {
      patrol: sanitizeRange(
        rawRanges?.patrol,
        DEFAULT_ENEMY_LEVEL_CONFIG.ranges.patrol
      ),
      pirate: sanitizeRange(
        rawRanges?.pirate,
        DEFAULT_ENEMY_LEVEL_CONFIG.ranges.pirate
      ),
      assault: sanitizeRange(
        rawRanges?.assault,
        DEFAULT_ENEMY_LEVEL_CONFIG.ranges.assault
      ),
      defend: sanitizeRange(
        rawRanges?.defend,
        DEFAULT_ENEMY_LEVEL_CONFIG.ranges.defend
      ),
      boss: sanitizeRange(
        rawRanges?.boss,
        DEFAULT_ENEMY_LEVEL_CONFIG.ranges.boss
      ),
    },
    peakChancePct: clampInt(
      obj?.peakChancePct,
      MIN_ENEMY_LEVEL_PEAK_CHANCE_PCT,
      MAX_ENEMY_LEVEL_PEAK_CHANCE_PCT,
      DEFAULT_ENEMY_LEVEL_CONFIG.peakChancePct
    ),
    enemyLevelCapOverMax: clampInt(
      obj?.enemyLevelCapOverMax,
      MIN_ENEMY_LEVEL_CAP_OVER_MAX,
      MAX_ENEMY_LEVEL_CAP_OVER_MAX,
      DEFAULT_ENEMY_LEVEL_CONFIG.enemyLevelCapOverMax
    ),
    capOverAnchor: clampInt(
      obj?.capOverAnchor,
      MIN_ENEMY_LEVEL_CAP_OVER_ANCHOR,
      MAX_ENEMY_LEVEL_CAP_OVER_ANCHOR,
      DEFAULT_ENEMY_LEVEL_CONFIG.capOverAnchor
    ),
    mkOffsetByMk: sanitizeMkOffsetByMk(obj?.mkOffsetByMk),
    ...(typeof obj?.rangesV2Applied === 'boolean'
      ? { rangesV2Applied: obj.rangesV2Applied }
      : {}),
  };
}

export function getMkLevelOffset(
  mkIndex: number,
  cfg?: Partial<EnemyLevelConfig> | null
): number {
  const safeCfg = sanitizeEnemyLevelConfig(cfg);
  const table = safeCfg.mkOffsetByMk;
  if (table.length === 0) return 0;
  const idx = Math.max(0, Math.floor(Number.isFinite(mkIndex) ? mkIndex : 0));
  return table[Math.min(idx, table.length - 1)] ?? 0;
}

export function getBaseMkIndex(
  pilot: Pick<PilotAccount, 'baseStates'> | null | undefined,
  sectorId: string
): number {
  const life = pilot?.baseStates?.[sectorId]?.life;
  if (!life) return 0;
  const node = getMapNodeById(sectorId);
  return getBaseMk(life, node?.baseType);
}

export function computePartyAnchorLevel(
  allyUnits: readonly Pick<CombatUnit, 'side' | 'level' | 'isStructure'>[],
  fallbackLevel: number
): number {
  let sum = 0;
  let count = 0;
  for (const unit of allyUnits) {
    if (unit.side !== 'ally' || unit.isStructure) continue;
    if (typeof unit.level === 'number' && Number.isFinite(unit.level)) {
      sum += unit.level;
      count += 1;
    }
  }
  if (count === 0) {
    return Math.max(1, Math.round(Number.isFinite(fallbackLevel) ? fallbackLevel : 1));
  }
  return Math.max(1, Math.round(sum / count));
}

export function resolveEnemyLevelRangeKind(
  kind: EnemyLevelRangeKind | BattleKind
): EnemyLevelRangeKind {
  if (
    kind === 'patrol' ||
    kind === 'pirate' ||
    kind === 'assault' ||
    kind === 'defend' ||
    kind === 'boss'
  ) {
    return kind;
  }
  // mission / event use the assault range
  return 'assault';
}

export function rollEnemyLevelOffset(
  kind: EnemyLevelRangeKind | BattleKind,
  cfg?: Partial<EnemyLevelConfig> | null,
  rng: () => number = Math.random
): number {
  const safeCfg = sanitizeEnemyLevelConfig(cfg);
  const rangeKey = resolveEnemyLevelRangeKind(kind);
  const range = safeCfg.ranges[rangeKey];

  if (safeCfg.peakChancePct >= 100) {
    return range.peak;
  }
  if (safeCfg.peakChancePct > 0 && rng() * 100 < safeCfg.peakChancePct) {
    return range.peak;
  }

  const span = Math.max(1, range.max - range.min + 1);
  const roll = Math.min(0.9999999999, Math.max(0, rng()));
  return range.min + Math.floor(roll * span);
}

export function clampEnemyLevel(
  rawLevel: number,
  cfg?: Partial<EnemyLevelConfig> | null
): number {
  if (!Number.isFinite(rawLevel)) return 1;
  const safeCfg = sanitizeEnemyLevelConfig(cfg);
  const maxEnemyLevel = Math.max(
    1,
    getMaxLevel() + safeCfg.enemyLevelCapOverMax
  );
  return Math.max(1, Math.min(maxEnemyLevel, Math.round(rawLevel)));
}

export interface EnemyLevelBand {
  min: number;
  max: number;
  mid: number;
}

export interface GetEnemyLevelBandOptions {
  sourceId?: string | null;
  hasBoss?: boolean;
  forceBoss?: boolean;
}

export function getEnemyLevelBand(
  kind: EnemyLevelRangeKind | BattleKind,
  cfg?: Partial<EnemyLevelConfig> | null,
  opts?: GetEnemyLevelBandOptions
): EnemyLevelBand {
  const safeCfg = sanitizeEnemyLevelConfig(cfg);
  let rangeKey: EnemyLevelRangeKind;
  if (opts?.hasBoss || opts?.forceBoss || kind === 'boss') {
    rangeKey = 'boss';
  } else if (kind === 'event' && isPirateIncidentId(opts?.sourceId)) {
    rangeKey = 'pirate';
  } else {
    rangeKey = resolveEnemyLevelRangeKind(kind);
  }
  const range = safeCfg.ranges[rangeKey];
  return {
    min: range.min,
    max: range.max,
    mid: Math.round((range.min + range.max) / 2),
  };
}
