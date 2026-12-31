import { getMapLanes, getMapNodeById } from '../data/maps';
import { getCachedConfig, setCachedConfig } from './configCache';
import type {
  BaseBuffBattleKind,
  BaseBuffDecayInfo,
  BaseBuffGainConfig,
  BaseBuffId,
  BaseBuffMonthLogEntry,
  BaseBuffOutcome,
  BaseBuffRowConfig,
  BaseBuffSource,
  BaseBuffsConfig,
  BaseBuffsMap,
  BaseBuffStateEntry,
  BaseBuffStatKey,
  BaseBuffStatPerRank,
  BaseCaptureConfig,
  BaseFaction,
  BaseTangVienLogEntry,
  BaseTangVienState,
  BattleKind,
  CombatSide,
  FleetEventsConfig,
  NationBuffsConfig,
  NationConfig,
  PilotAccount,
  TangVienConfig,
  TangVienSide,
} from '../types/game';
import { isFleetEventPausingTangVien } from './fleetEvents';
import {
  formatTakeoverEffectText,
  getTakeoverBattleBonus,
} from './baseCapture';
import {
  getGuardAlertRankMult,
  getSupportHauThuanRankMult,
} from './nationBuffs';
import { getPolicyRankMultiplier } from './nationPolicies';
import { getBaseAdmiralMods } from './admirals';

export const BASE_BUFF_IDS = {
  CANH_GIAC: 'canh_giac',
  SI_KHI: 'si_khi',
  CONG_SU: 'cong_su',
  TIEP_TE: 'tiep_te',
  HAU_THUAN: 'hau_thuan',
  TUAN_PHONG: 'tuan_phong',
  TRUY_QUET: 'truy_quet',
  TANG_VIEN: 'tang_vien',
} as const;

const VALID_TANG_VIEN_SIDES: ReadonlySet<TangVienSide> = new Set([
  'allied',
  'hostile',
  'pirate',
]);

const TANG_VIEN_SIDE_ORDER: readonly TangVienSide[] = [
  'hostile',
  'pirate',
  'allied',
];

export const DEFAULT_TANG_VIEN_CONFIG: TangVienConfig = {
  enabled: true,
  maxStacks: 5,
  gearMin: 1,
  gearMax: 2,
};

const VALID_BUFF_SOURCES: ReadonlySet<BaseBuffSource> = new Set([
  'player',
  'npc_clash',
  'raid',
  'pirate',
  'auto',
  'chi_vien',
  'aid',
  'neighbour_lost',
  'siege',
]);

const VALID_BUFF_OUTCOMES: ReadonlySet<BaseBuffOutcome> = new Set([
  'win',
  'draw',
  'lose',
]);

const VALID_BUFF_STATS: ReadonlySet<BaseBuffStatKey> = new Set([
  'maxHpPct',
  'maxShieldPct',
  'defPct',
  'atkPct',
  'evaPct',
  'shieldRegenPct',
  'spStartPct',
  'healPct',
  'shipsPer3Ranks',
  'speedPct',
  'damageVsPiratePct',
  'pirateCreditPct',
]);

const VALID_BATTLE_KINDS: ReadonlySet<BaseBuffBattleKind> = new Set([
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
  'pirate',
]);

export const DEFAULT_BASE_BUFF_ROWS: BaseBuffRowConfig[] = [
  {
    id: BASE_BUFF_IDS.CANH_GIAC,
    nameVi: 'Cảnh giác',
    nameEn: 'Alertness',
    icon: 'visibility',
    enabled: true,
    gain: { win: 1, draw: 2, lose: 3 },
    perRank: [
      { stat: 'maxHpPct', value: 5 },
      { stat: 'maxShieldPct', value: 5 },
      { stat: 'defPct', value: 3 },
    ],
    kinds: [],
    rankMax: 0,
    idleMonths: 0,
  },
  {
    id: BASE_BUFF_IDS.SI_KHI,
    nameVi: 'Sĩ khí',
    nameEn: 'Morale',
    icon: 'military_tech',
    enabled: true,
    gain: { win: 1 },
    perRank: [
      { stat: 'atkPct', value: 3 },
      { stat: 'evaPct', value: 2 },
    ],
    kinds: [],
    rankMax: 0,
    idleMonths: 0,
  },
  {
    id: BASE_BUFF_IDS.CONG_SU,
    nameVi: 'Công sự',
    nameEn: 'Fortification',
    icon: 'shield',
    enabled: true,
    gain: { trigger: 1 },
    perRank: [
      { stat: 'defPct', value: 4 },
      { stat: 'shieldRegenPct', value: 5 },
    ],
    kinds: [],
    rankMax: 0,
    idleMonths: 0,
  },
  {
    id: BASE_BUFF_IDS.TIEP_TE,
    nameVi: 'Tiếp tế',
    nameEn: 'Resupply',
    icon: 'inventory_2',
    enabled: true,
    gain: { trigger: 1 },
    perRank: [
      { stat: 'spStartPct', value: 5 },
      { stat: 'healPct', value: 3 },
    ],
    kinds: [],
    rankMax: 0,
    idleMonths: 0,
  },
  {
    id: BASE_BUFF_IDS.HAU_THUAN,
    nameVi: 'Hậu thuẫn',
    nameEn: 'Backing',
    icon: 'groups',
    enabled: true,
    gain: { trigger: 2 },
    perRank: [{ stat: 'shipsPer3Ranks', value: 1 }],
    kinds: [],
    rankMax: 0,
    idleMonths: 0,
  },
  {
    id: BASE_BUFF_IDS.TUAN_PHONG,
    nameVi: 'Tuần phòng',
    nameEn: 'Patrol Readiness',
    icon: 'radar',
    enabled: true,
    gain: { win: 1 },
    perRank: [
      { stat: 'evaPct', value: 2 },
      { stat: 'speedPct', value: 2 },
    ],
    kinds: [],
    rankMax: 0,
    idleMonths: 3,
  },
  {
    id: BASE_BUFF_IDS.TRUY_QUET,
    nameVi: 'Truy quét',
    nameEn: 'Pirate Sweep',
    icon: 'crisis_alert',
    enabled: true,
    gain: { win: 2 },
    perRank: [
      { stat: 'damageVsPiratePct', value: 4 },
      { stat: 'pirateCreditPct', value: 5 },
    ],
    kinds: [],
    rankMax: 0,
    idleMonths: 3,
  },
];

export const DEFAULT_BASE_BUFFS_CONFIG: BaseBuffsConfig = {
  switchOn: true,
  npcRankFactor: 1,
  buffs: DEFAULT_BASE_BUFF_ROWS.map(cloneBaseBuffRow),
  tangVien: { ...DEFAULT_TANG_VIEN_CONFIG },
};

function cloneBaseBuffRow(row: BaseBuffRowConfig): BaseBuffRowConfig {
  return {
    id: row.id,
    nameVi: row.nameVi,
    nameEn: row.nameEn,
    icon: row.icon,
    enabled: row.enabled,
    gain: { ...row.gain },
    perRank: row.perRank.map((entry) => ({ ...entry })),
    kinds: [...row.kinds],
    rankMax: row.rankMax,
    idleMonths: row.idleMonths,
  };
}

export function cloneBaseBuffsConfig(
  cfg: BaseBuffsConfig = DEFAULT_BASE_BUFFS_CONFIG
): BaseBuffsConfig {
  return {
    switchOn: cfg.switchOn,
    npcRankFactor: cfg.npcRankFactor,
    buffs: cfg.buffs.map(cloneBaseBuffRow),
    tangVien: sanitizeTangVienConfig(cfg.tangVien),
  };
}

function sanitizeNonNegNum(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, raw);
}

function sanitizeNonNegInt(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.floor(raw));
}

function sanitizeGain(
  raw: unknown,
  fallback: BaseBuffGainConfig
): BaseBuffGainConfig {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const val = Math.max(0, Math.floor(raw));
    if (fallback.trigger !== undefined) return { trigger: val };
    if (fallback.win !== undefined && fallback.draw === undefined && fallback.lose === undefined) {
      return { win: val };
    }
    return { ...fallback, win: val };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const obj = raw as Record<string, unknown>;
  const next: BaseBuffGainConfig = {};
  if (fallback.win !== undefined || obj.win !== undefined) {
    next.win = sanitizeNonNegInt(obj.win, fallback.win ?? 0);
  }
  if (fallback.draw !== undefined || obj.draw !== undefined) {
    next.draw = sanitizeNonNegInt(obj.draw, fallback.draw ?? 0);
  }
  if (fallback.lose !== undefined || obj.lose !== undefined) {
    next.lose = sanitizeNonNegInt(obj.lose, fallback.lose ?? 0);
  }
  if (fallback.trigger !== undefined || obj.trigger !== undefined) {
    next.trigger = sanitizeNonNegInt(obj.trigger, fallback.trigger ?? 0);
  }
  return Object.keys(next).length > 0 ? next : { ...fallback };
}

function sanitizePerRank(
  raw: unknown,
  fallback: BaseBuffStatPerRank[]
): BaseBuffStatPerRank[] {
  if (!Array.isArray(raw)) {
    return fallback.map((e) => ({ ...e }));
  }
  const out: BaseBuffStatPerRank[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const stat = obj.stat as BaseBuffStatKey;
    if (!VALID_BUFF_STATS.has(stat)) continue;
    const value =
      typeof obj.value === 'number' && Number.isFinite(obj.value)
        ? Math.max(0, obj.value)
        : 0;
    out.push({ stat, value });
  }
  return out.length > 0 ? out : fallback.map((e) => ({ ...e }));
}

function sanitizeKinds(
  raw: unknown,
  fallback: BaseBuffBattleKind[]
): BaseBuffBattleKind[] {
  if (!Array.isArray(raw)) return [...fallback];
  const out: BaseBuffBattleKind[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && VALID_BATTLE_KINDS.has(item as BaseBuffBattleKind)) {
      if (!out.includes(item as BaseBuffBattleKind)) {
        out.push(item as BaseBuffBattleKind);
      }
    }
  }
  return out;
}

function sanitizeBaseBuffRow(
  raw: unknown,
  fallback: BaseBuffRowConfig
): BaseBuffRowConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneBaseBuffRow(fallback);
  }
  const obj = raw as Record<string, unknown>;
  return {
    id:
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim()
        : fallback.id,
    nameVi:
      typeof obj.nameVi === 'string' && obj.nameVi.trim().length > 0
        ? obj.nameVi.trim()
        : fallback.nameVi,
    nameEn:
      typeof obj.nameEn === 'string' && obj.nameEn.trim().length > 0
        ? obj.nameEn.trim()
        : fallback.nameEn,
    icon:
      typeof obj.icon === 'string' && obj.icon.trim().length > 0
        ? obj.icon.trim()
        : fallback.icon,
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    gain: sanitizeGain(obj.gain, fallback.gain),
    perRank: sanitizePerRank(obj.perRank, fallback.perRank),
    kinds: sanitizeKinds(obj.kinds, fallback.kinds),
    rankMax: sanitizeNonNegInt(obj.rankMax, fallback.rankMax),
    idleMonths: sanitizeNonNegInt(obj.idleMonths, fallback.idleMonths),
  };
}

export function sanitizeTangVienConfig(raw?: unknown): TangVienConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_TANG_VIEN_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const enabled =
    typeof obj.enabled === 'boolean'
      ? obj.enabled
      : DEFAULT_TANG_VIEN_CONFIG.enabled;
  const maxStacks = Math.min(
    999_999_999,
    sanitizeNonNegInt(obj.maxStacks, DEFAULT_TANG_VIEN_CONFIG.maxStacks)
  );
  const gearMin = Math.min(
    999_999_999,
    sanitizeNonNegInt(obj.gearMin, DEFAULT_TANG_VIEN_CONFIG.gearMin)
  );
  const rawMax = Math.min(
    999_999_999,
    sanitizeNonNegInt(obj.gearMax, DEFAULT_TANG_VIEN_CONFIG.gearMax)
  );
  const gearMax = Math.max(gearMin, rawMax);
  return { enabled, maxStacks, gearMin, gearMax };
}

export function sanitizeBaseTangVienState(
  raw?: unknown
): BaseTangVienState | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const stacks: Partial<Record<TangVienSide, number>> = {};
  if (obj.stacks && typeof obj.stacks === 'object' && !Array.isArray(obj.stacks)) {
    for (const [k, v] of Object.entries(obj.stacks as Record<string, unknown>)) {
      if (!VALID_TANG_VIEN_SIDES.has(k as TangVienSide)) continue;
      const n = sanitizeNonNegInt(v, 0);
      if (n > 0) {
        stacks[k as TangVienSide] = n;
      }
    }
  }
  const monthLog: BaseTangVienLogEntry[] = [];
  if (Array.isArray(obj.monthLog)) {
    for (const item of obj.monthLog) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const m = item as Record<string, unknown>;
      const source = m.source as BaseBuffSource;
      const winnerSide = m.winnerSide as TangVienSide;
      const loserSide = m.loserSide as TangVienSide;
      if (!VALID_BUFF_SOURCES.has(source)) continue;
      if (!VALID_TANG_VIEN_SIDES.has(winnerSide)) continue;
      if (!VALID_TANG_VIEN_SIDES.has(loserSide)) continue;
      const day = sanitizeNonNegInt(m.day, 0);
      const delta = sanitizeNonNegInt(m.delta, 0);
      const battleKind =
        typeof m.battleKind === 'string' &&
        VALID_BATTLE_KINDS.has(m.battleKind as BaseBuffBattleKind)
          ? (m.battleKind as BaseBuffBattleKind)
          : undefined;
      monthLog.push({
        day,
        source,
        ...(battleKind ? { battleKind } : {}),
        winnerSide,
        loserSide,
        delta,
      });
    }
  }
  if (Object.keys(stacks).length === 0 && monthLog.length === 0) {
    return undefined;
  }
  return { stacks, monthLog };
}

const baseBuffsConfigCache = new WeakMap<object, BaseBuffsConfig>();

export function sanitizeBaseBuffsConfig(raw?: unknown): BaseBuffsConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneBaseBuffsConfig(DEFAULT_BASE_BUFFS_CONFIG);
  }
  const cached = getCachedConfig(baseBuffsConfigCache, raw);
  if (cached) return cached;
  const obj = raw as Record<string, unknown>;
  const rawBuffs = Array.isArray(obj.buffs) ? obj.buffs : [];
  const rawById = new Map<string, unknown>();
  for (const item of rawBuffs) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const id = (item as Record<string, unknown>).id;
      if (typeof id === 'string' && id.trim().length > 0) {
        rawById.set(id.trim(), item);
      }
    }
  }
  const buffs: BaseBuffRowConfig[] = DEFAULT_BASE_BUFF_ROWS.map((defRow) =>
    sanitizeBaseBuffRow(rawById.get(defRow.id), defRow)
  );
  // Preserve any custom rows added via Admin if present
  const defaultIds = new Set<string>(DEFAULT_BASE_BUFF_ROWS.map((r) => r.id));
  for (const item of rawBuffs) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    if (!id || defaultIds.has(id)) continue;
    const customFallback: BaseBuffRowConfig = {
      id,
      nameVi: id,
      nameEn: id,
      icon: 'bolt',
      enabled: true,
      gain: { trigger: 1 },
      perRank: [],
      kinds: [],
      rankMax: 0,
      idleMonths: 0,
    };
    const row = sanitizeBaseBuffRow(item, customFallback);
    if (row.perRank.length > 0) {
      buffs.push(row);
    }
  }

  return setCachedConfig(baseBuffsConfigCache, raw, {
    switchOn: typeof obj.switchOn === 'boolean' ? obj.switchOn : true,
    npcRankFactor: sanitizeNonNegNum(obj.npcRankFactor, 1),
    buffs,
    tangVien: sanitizeTangVienConfig(obj.tangVien),
  });
}

export function sanitizeBaseBuffsMap(raw?: unknown): BaseBuffsMap | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const out: BaseBuffsMap = {};
  for (const [id, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!id || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    const obj = val as Record<string, unknown>;
    const rank = sanitizeNonNegInt(obj.rank, 0);
    if (rank <= 0) continue;
    const idle = sanitizeNonNegInt(obj.idle, 0);
    const monthLog: BaseBuffMonthLogEntry[] = [];
    if (Array.isArray(obj.monthLog)) {
      for (const item of obj.monthLog) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const m = item as Record<string, unknown>;
        const source = m.source as BaseBuffSource;
        if (!VALID_BUFF_SOURCES.has(source)) continue;
        const day = sanitizeNonNegInt(m.day, 0);
        const delta = sanitizeNonNegInt(m.delta, 0);
        const outcome =
          typeof m.outcome === 'string' &&
          VALID_BUFF_OUTCOMES.has(m.outcome as BaseBuffOutcome)
            ? (m.outcome as BaseBuffOutcome)
            : undefined;
        monthLog.push({
          day,
          source,
          ...(outcome ? { outcome } : {}),
          delta,
        });
      }
    }
    let decay: BaseBuffDecayInfo | undefined;
    if (obj.decay && typeof obj.decay === 'object' && !Array.isArray(obj.decay)) {
      const d = obj.decay as Record<string, unknown>;
      const from = sanitizeNonNegInt(d.from, 0);
      const to = sanitizeNonNegInt(d.to, 0);
      if (from > 0) {
        decay = { from, to };
      }
    }
    out[id] = {
      rank,
      idle,
      monthLog,
      ...(decay ? { decay } : {}),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function getBaseBuffRow(
  cfg: BaseBuffsConfig,
  id: BaseBuffId
): BaseBuffRowConfig | undefined {
  return cfg.buffs.find((b) => b.id === id);
}

// ---------------------------------------------------------------------------
// ITEM 2 — Gain & Faction-Change Clearing
// ---------------------------------------------------------------------------

export type BaseBuffEvent =
  | {
      type: 'battle';
      source: 'player' | 'npc_clash' | 'raid' | 'pirate' | 'auto';
      holderOutcome: BaseBuffOutcome;
      battleKind?: BattleKind | 'pirate';
      isPirate?: boolean;
    }
  | {
      type: 'siege';
      hpLost?: number;
      hpBefore?: number;
      hpAfter?: number;
      maxHp: number;
      fromNpcClash?: boolean;
    }
  | {
      type: 'chi_vien';
      count?: number;
    }
  | {
      type: 'aid';
    }
  | {
      type: 'neighbour_lost';
      lostSectorId?: string;
    };

/**
 * Resolves battle outcome from the perspective of the faction HOLDING `sectorId`
 * at the moment of a player battle.
 */
export function resolvePlayerBattleHolderOutcome(
  holderFaction: BaseFaction,
  won: boolean,
  retreated: boolean
): BaseBuffOutcome {
  if (retreated) return 'draw';
  if (holderFaction === 'allied') {
    return won ? 'win' : 'lose';
  }
  // Hostile or neutral base: player victory means the holder LOST; player defeat means the holder WON.
  return won ? 'lose' : 'win';
}

function scaleBuffGain(
  raw: number,
  isNpcClashOrRaid: boolean,
  npcRankFactor: number
): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  if (!isNpcClashOrRaid) return Math.floor(raw);
  const factor = Math.max(0, npcRankFactor);
  if (factor <= 0) return 0;
  return Math.ceil(raw * factor);
}

export function clearBaseBuffs(
  pilot: PilotAccount,
  sectorId: string
): PilotAccount {
  const baseState = pilot.baseStates?.[sectorId];
  if (!baseState || (!baseState.buffs && !baseState.tangVien)) return pilot;
  const nextBase = { ...baseState };
  delete nextBase.buffs;
  delete nextBase.tangVien;
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: nextBase,
    },
  };
}

export interface TangVienInfo {
  side: TangVienSide;
  stacks: number;
  gearRange: [number, number];
}

export function getTangVienStacks(
  pilot: Pick<PilotAccount, 'baseStates'> & Partial<Pick<PilotAccount, 'fleetEvents'>>,
  sectorId: string,
  side: TangVienSide,
  baseBuffsCfg?: BaseBuffsConfig | null,
  fleetEventsCfg?: Partial<FleetEventsConfig> | null
): number {
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);
  const tvCfg = sanitizeTangVienConfig(cfg.tangVien);
  if (!cfg.switchOn || !tvCfg.enabled || tvCfg.maxStacks <= 0) return 0;
  if (isFleetEventPausingTangVien(pilot, sectorId, fleetEventsCfg)) return 0;
  const raw = pilot.baseStates?.[sectorId]?.tangVien?.stacks?.[side] ?? 0;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.min(tvCfg.maxStacks, Math.floor(raw));
}

export function getTangVienInfo(
  pilot: Pick<PilotAccount, 'baseStates'>,
  baseId: string,
  baseBuffsCfg?: BaseBuffsConfig | null,
  preferredSide?: TangVienSide
): TangVienInfo | null {
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);
  const tvCfg = sanitizeTangVienConfig(cfg.tangVien);
  if (!cfg.switchOn || !tvCfg.enabled || tvCfg.maxStacks <= 0) return null;
  const tvState = pilot.baseStates?.[baseId]?.tangVien;
  if (!tvState) return null;

  const pickSide = (): { side: TangVienSide; stacks: number } | null => {
    if (preferredSide) {
      const s = getTangVienStacks(pilot, baseId, preferredSide, cfg);
      return s > 0 ? { side: preferredSide, stacks: s } : null;
    }
    let best: { side: TangVienSide; stacks: number } | null = null;
    for (const side of TANG_VIEN_SIDE_ORDER) {
      const s = getTangVienStacks(pilot, baseId, side, cfg);
      if (s > 0 && (!best || s > best.stacks)) {
        best = { side, stacks: s };
      }
    }
    return best;
  };

  const chosen = pickSide();
  if (!chosen) return null;
  return {
    side: chosen.side,
    stacks: chosen.stacks,
    gearRange: [
      chosen.stacks * tvCfg.gearMin,
      chosen.stacks * tvCfg.gearMax,
    ],
  };
}

export function rollTangVienExtraGear(
  stacks: number,
  baseBuffsCfg?: BaseBuffsConfig | null,
  rng: () => number = Math.random
): number {
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);
  const tvCfg = sanitizeTangVienConfig(cfg.tangVien);
  if (!cfg.switchOn || !tvCfg.enabled || tvCfg.maxStacks <= 0) return 0;
  const count = Math.min(tvCfg.maxStacks, Math.max(0, Math.floor(stacks)));
  if (count <= 0) return 0;
  const min = tvCfg.gearMin;
  const max = Math.max(min, tvCfg.gearMax);
  const span = max - min + 1;
  let total = 0;
  for (let i = 0; i < count; i++) {
    const roll = span <= 1 ? min : min + Math.floor(Math.max(0, Math.min(0.9999999, rng())) * span);
    total += roll;
  }
  return total;
}

export function recordTangVienBattleOutcome(
  pilot: PilotAccount,
  sectorId: string,
  opts: {
    winnerSide: TangVienSide;
    loserSide: TangVienSide;
    source: BaseBuffSource;
    battleKind?: BaseBuffBattleKind;
    day: number;
  },
  baseBuffsCfg?: BaseBuffsConfig | null,
  fleetEventsCfg?: Partial<FleetEventsConfig> | null
): PilotAccount {
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);
  const tvCfg = sanitizeTangVienConfig(cfg.tangVien);
  if (!cfg.switchOn || !tvCfg.enabled || tvCfg.maxStacks <= 0) return pilot;
  if (isFleetEventPausingTangVien(pilot, sectorId, fleetEventsCfg)) return pilot;
  const baseState = pilot.baseStates?.[sectorId];
  if (!baseState) return pilot;
  const { winnerSide, loserSide, source, battleKind } = opts;
  if (winnerSide === loserSide) return pilot;

  const safeDay =
    typeof opts.day === 'number' && Number.isFinite(opts.day)
      ? Math.max(0, Math.floor(opts.day))
      : Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const prev = baseState.tangVien;
  const nextStacks: Partial<Record<TangVienSide, number>> = {
    ...(prev?.stacks ?? {}),
  };
  let nextLog: BaseTangVienLogEntry[] = [...(prev?.monthLog ?? [])];
  let changed = false;

  // 1. If the losing side had stacks here, clear its stacks and its source log lines
  if ((nextStacks[loserSide] ?? 0) > 0) {
    delete nextStacks[loserSide];
    nextLog = nextLog.filter((e) => e.winnerSide !== loserSide);
    changed = true;
  }

  // 2. If the winning side is an opponent of the base holder (allied vs hostile/pirate, hostile vs allied/pirate),
  //    it gains +1 stack (cap maxStacks)
  const holderFaction = baseState.faction;
  const winnerIsOpponent = winnerSide !== holderFaction;
  if (winnerIsOpponent) {
    const cur = Math.max(0, Math.floor(nextStacks[winnerSide] ?? 0));
    const capped = Math.min(tvCfg.maxStacks, cur + 1);
    const delta = capped - cur;
    if (capped > 0) {
      nextStacks[winnerSide] = capped;
      if (delta > 0) {
        nextLog.push({
          day: safeDay,
          source,
          ...(battleKind ? { battleKind } : {}),
          winnerSide,
          loserSide,
          delta,
        });
        changed = true;
      } else if (cur !== capped) {
        changed = true;
      }
    }
  }

  if (!changed) return pilot;

  const hasAny = Object.keys(nextStacks).length > 0;
  const nextBase = { ...baseState };
  if (hasAny) {
    nextBase.tangVien = {
      stacks: nextStacks,
      monthLog: nextLog,
    };
  } else {
    delete nextBase.tangVien;
  }

  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: nextBase,
    },
  };
}

export function addBaseBuffEvent(
  pilot: PilotAccount,
  sectorId: string,
  event: BaseBuffEvent,
  day: number,
  baseBuffsCfg?: BaseBuffsConfig | null,
  nationCfg?: Partial<NationConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): PilotAccount {
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);
  if (!cfg.switchOn) return pilot;
  const baseState = pilot.baseStates?.[sectorId];
  if (!baseState) return pilot;

  const safeDay =
    typeof day === 'number' && Number.isFinite(day)
      ? Math.max(0, Math.floor(day))
      : Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const triggers: Array<{
    buffId: BaseBuffId;
    rawDelta: number;
    source: BaseBuffSource;
    outcome?: BaseBuffOutcome;
    isNpc: boolean;
  }> = [];

  if (event.type === 'battle') {
    const isNpc = event.source === 'npc_clash' || event.source === 'raid';
    const isPirate = Boolean(
      event.isPirate ||
        event.battleKind === 'pirate' ||
        event.source === 'pirate'
    );
    const canhGiac = getBaseBuffRow(cfg, BASE_BUFF_IDS.CANH_GIAC);
    if (canhGiac && canhGiac.enabled) {
      const raw =
        event.holderOutcome === 'win'
          ? canhGiac.gain.win ?? 1
          : event.holderOutcome === 'draw'
          ? canhGiac.gain.draw ?? 2
          : canhGiac.gain.lose ?? 3;
      triggers.push({
        buffId: canhGiac.id,
        rawDelta: raw,
        source: event.source,
        outcome: event.holderOutcome,
        isNpc,
      });
    }

    if (event.holderOutcome === 'win') {
      const admBaseMods = getBaseAdmiralMods(pilot, sectorId);
      const siKhi = getBaseBuffRow(cfg, BASE_BUFF_IDS.SI_KHI);
      if (siKhi && siKhi.enabled) {
        triggers.push({
          buffId: siKhi.id,
          rawDelta:
            (siKhi.gain.win ?? siKhi.gain.trigger ?? 1) +
            admBaseMods.siKhiRankPerWin,
          source: event.source,
          outcome: 'win',
          isNpc,
        });
      }

      if (event.battleKind === 'patrol') {
        const tuanPhong = getBaseBuffRow(cfg, BASE_BUFF_IDS.TUAN_PHONG);
        if (tuanPhong && tuanPhong.enabled) {
          triggers.push({
            buffId: tuanPhong.id,
            rawDelta: tuanPhong.gain.win ?? tuanPhong.gain.trigger ?? 1,
            source: event.source,
            outcome: 'win',
            isNpc,
          });
        }
      }

      if (isPirate) {
        const truyQuet = getBaseBuffRow(cfg, BASE_BUFF_IDS.TRUY_QUET);
        if (truyQuet && truyQuet.enabled) {
          const baseTruyQuetDelta = truyQuet.gain.win ?? truyQuet.gain.trigger ?? 2;
          const boostedTruyQuetDelta =
            admBaseMods.truyQuetRankBonusPct > 0
              ? Number(
                  (
                    baseTruyQuetDelta *
                    (1 + admBaseMods.truyQuetRankBonusPct / 100)
                  ).toFixed(4)
                )
              : baseTruyQuetDelta;
          triggers.push({
            buffId: truyQuet.id,
            rawDelta: boostedTruyQuetDelta,
            source: event.source,
            outcome: 'win',
            isNpc,
          });
        }
      }
    }
  } else if (event.type === 'siege') {
    const congSu = getBaseBuffRow(cfg, BASE_BUFF_IDS.CONG_SU);
    if (congSu && congSu.enabled && event.maxHp > 0) {
      let steps = 0;
      if (
        typeof event.hpBefore === 'number' &&
        typeof event.hpAfter === 'number' &&
        Number.isFinite(event.hpBefore) &&
        Number.isFinite(event.hpAfter)
      ) {
        const lostBeforePct = Math.max(
          0,
          Math.min(100, ((event.maxHp - event.hpBefore) / event.maxHp) * 100)
        );
        const lostAfterPct = Math.max(
          0,
          Math.min(100, ((event.maxHp - event.hpAfter) / event.maxHp) * 100)
        );
        steps = Math.max(
          0,
          Math.floor(lostAfterPct / 10 + 1e-9) -
            Math.floor(lostBeforePct / 10 + 1e-9)
        );
      } else if (
        typeof event.hpLost === 'number' &&
        Number.isFinite(event.hpLost) &&
        event.hpLost > 0
      ) {
        steps = Math.floor(((event.hpLost / event.maxHp) * 100) / 10 + 1e-9);
      }
      if (steps > 0) {
        triggers.push({
          buffId: congSu.id,
          rawDelta: steps * (congSu.gain.trigger ?? 1),
          source: 'siege',
          isNpc: Boolean(event.fromNpcClash),
        });
      }
    }
  } else if (event.type === 'chi_vien') {
    const tiepTe = getBaseBuffRow(cfg, BASE_BUFF_IDS.TIEP_TE);
    if (tiepTe && tiepTe.enabled) {
      const count = Math.max(1, Math.floor(event.count ?? 1));
      triggers.push({
        buffId: tiepTe.id,
        rawDelta: count * (tiepTe.gain.trigger ?? 1),
        source: 'chi_vien',
        isNpc: false,
      });
    }
  } else if (event.type === 'aid') {
    const tiepTe = getBaseBuffRow(cfg, BASE_BUFF_IDS.TIEP_TE);
    if (tiepTe && tiepTe.enabled) {
      triggers.push({
        buffId: tiepTe.id,
        rawDelta: tiepTe.gain.trigger ?? 1,
        source: 'aid',
        isNpc: false,
      });
    }
  } else if (event.type === 'neighbour_lost') {
    const hauThuan = getBaseBuffRow(cfg, BASE_BUFF_IDS.HAU_THUAN);
    if (hauThuan && hauThuan.enabled) {
      triggers.push({
        buffId: hauThuan.id,
        rawDelta: hauThuan.gain.trigger ?? 2,
        source: 'neighbour_lost',
        isNpc: false,
      });
    }
  }

  const applyTangVienForBattle = (targetPilot: PilotAccount): PilotAccount => {
    if (event.type !== 'battle') return targetPilot;
    if (event.holderOutcome === 'draw') return targetPilot;
    const holderFaction = targetPilot.baseStates?.[sectorId]?.faction;
    if (!holderFaction) return targetPilot;
    const isPirate = Boolean(
      event.isPirate ||
        event.battleKind === 'pirate' ||
        event.source === 'pirate'
    );
    const opponentSide: TangVienSide = isPirate
      ? 'pirate'
      : holderFaction === 'allied'
        ? 'hostile'
        : 'allied';
    const holderSide: TangVienSide =
      holderFaction === 'allied' ? 'allied' : 'hostile';
    if (opponentSide === holderSide) return targetPilot;
    const winnerSide =
      event.holderOutcome === 'lose' ? opponentSide : holderSide;
    const loserSide =
      event.holderOutcome === 'lose' ? holderSide : opponentSide;
    return recordTangVienBattleOutcome(
      targetPilot,
      sectorId,
      {
        winnerSide,
        loserSide,
        source: event.source,
        battleKind: event.battleKind,
        day: safeDay,
      },
      cfg
    );
  };

  if (triggers.length === 0) {
    return applyTangVienForBattle(pilot);
  }

  const prevBuffs: BaseBuffsMap = baseState.buffs ? { ...baseState.buffs } : {};
  let changed = false;

  const baseFaction = baseState.faction;
  for (const trig of triggers) {
    const row = getBaseBuffRow(cfg, trig.buffId);
    if (!row || !row.enabled) continue;
    const baseDelta = scaleBuffGain(trig.rawDelta, trig.isNpc, cfg.npcRankFactor);
    if (baseDelta <= 0) continue;
    const policyMult =
      baseFaction === 'allied' || baseFaction === 'hostile'
        ? getPolicyRankMultiplier(pilot, baseFaction, row.id, nationCfg)
        : 1;
    let nationBuffMult = 1;
    if (baseFaction === 'allied' || baseFaction === 'hostile') {
      if (row.id === BASE_BUFF_IDS.CANH_GIAC) {
        nationBuffMult *= getGuardAlertRankMult(
          pilot,
          sectorId,
          baseFaction,
          nationBuffsCfg
        );
      } else if (row.id === BASE_BUFF_IDS.HAU_THUAN) {
        nationBuffMult *= getSupportHauThuanRankMult(
          pilot,
          baseFaction,
          nationBuffsCfg
        );
      }
    }
    const totalMult = policyMult * nationBuffMult;
    const delta =
      totalMult === 1
        ? baseDelta
        : Math.max(0, Math.ceil(baseDelta * totalMult - 1e-9));
    if (delta <= 0) continue;

    const existing = prevBuffs[row.id];
    const currentRank = existing?.rank ?? 0;
    const nextRank =
      row.rankMax > 0 ? Math.min(row.rankMax, currentRank + delta) : currentRank + delta;
    if (nextRank <= 0) continue;

    const logEntry: BaseBuffMonthLogEntry = {
      day: safeDay,
      source: trig.source,
      ...(trig.outcome ? { outcome: trig.outcome } : {}),
      delta,
    };

    prevBuffs[row.id] = {
      rank: nextRank,
      idle: 0,
      monthLog: [...(existing?.monthLog ?? []), logEntry],
      ...(existing?.decay ? { decay: { ...existing.decay } } : {}),
    };
    changed = true;
  }

  const pilotAfterBuffs = changed
    ? {
        ...pilot,
        baseStates: {
          ...pilot.baseStates,
          [sectorId]: {
            ...baseState,
            buffs: prevBuffs,
          },
        },
      }
    : pilot;

  return applyTangVienForBattle(pilotAfterBuffs);
}

/**
 * Finds all directly connected neighbour sector IDs of `sectorId` via active map lanes.
 */
function getAdjacentSectorIds(sectorId: string): string[] {
  const lanes = getMapLanes();
  const neighbours = new Set<string>();
  for (const lane of lanes) {
    if (lane.from === sectorId) neighbours.add(lane.to);
    else if (lane.to === sectorId) neighbours.add(lane.from);
  }
  return Array.from(neighbours);
}

/**
 * Handles a base changing faction:
 * 1) Removes ALL buffs of that base (rank 0, logs cleared).
 * 2) Grants B5 Hậu thuẫn to every adjacent neighbour still held by `previousFaction`
 *    when a warring faction ('allied' or 'hostile') loses a base.
 */
export function onBaseFactionChanged(
  pilot: PilotAccount,
  sectorId: string,
  previousFaction: BaseFaction,
  newFaction: BaseFaction,
  day: number,
  baseBuffsCfg?: BaseBuffsConfig | null,
  nationCfg?: Partial<NationConfig> | null,
  nationBuffsCfg?: Partial<NationBuffsConfig> | null
): PilotAccount {
  if (previousFaction === newFaction) return pilot;
  let nextPilot = clearBaseBuffs(pilot, sectorId);

  if (previousFaction === 'allied' || previousFaction === 'hostile') {
    const neighbours = getAdjacentSectorIds(sectorId);
    for (const nid of neighbours) {
      const nState = nextPilot.baseStates?.[nid];
      if (!nState || nState.faction !== previousFaction) continue;
      nextPilot = addBaseBuffEvent(
        nextPilot,
        nid,
        { type: 'neighbour_lost', lostSectorId: sectorId },
        day,
        baseBuffsCfg,
        nationCfg,
        nationBuffsCfg
      );
    }
  }
  return nextPilot;
}

// ---------------------------------------------------------------------------
// ITEM 3 — Monthly Decay at World Month Start
// ---------------------------------------------------------------------------

export function halveBaseBuffRank(rank: number): number {
  const safe = Math.max(0, Math.floor(rank));
  if (safe <= 1) return 0;
  return Math.ceil(safe / 2);
}

export function applyMonthlyBaseBuffDecay(
  pilot: PilotAccount,
  baseBuffsCfg?: BaseBuffsConfig | null
): PilotAccount {
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);
  const baseStates = pilot.baseStates;
  if (!baseStates) return pilot;

  let anyChanged = false;
  const nextBaseStates: typeof baseStates = { ...baseStates };

  for (const [sectorId, baseState] of Object.entries(baseStates)) {
    if (!baseState) continue;
    const hasBuffs = Boolean(baseState.buffs && Object.keys(baseState.buffs).length > 0);
    const hasTangVienLog = Boolean(baseState.tangVien && baseState.tangVien.monthLog.length > 0);
    if (!hasBuffs && !hasTangVienLog) continue;

    let updatedBase = { ...baseState };

    if (hasBuffs && baseState.buffs) {
      const entries = Object.entries(baseState.buffs);
      const nextBuffs: BaseBuffsMap = {};
      for (const [buffId, entry] of entries) {
        if (!entry || entry.rank <= 0) continue;
        const row = getBaseBuffRow(cfg, buffId);
        const idleMonths = row ? Math.max(0, Math.floor(row.idleMonths)) : 0;

        if (idleMonths <= 0) {
          const nextRank = halveBaseBuffRank(entry.rank);
          if (nextRank > 0) {
            nextBuffs[buffId] = {
              rank: nextRank,
              idle: 0,
              monthLog: [],
              decay: { from: entry.rank, to: nextRank },
            };
          }
          anyChanged = true;
        } else {
          const hadEventThisMonth = Array.isArray(entry.monthLog) && entry.monthLog.length > 0;
          if (hadEventThisMonth) {
            nextBuffs[buffId] = {
              rank: entry.rank,
              idle: 0,
              monthLog: [],
            };
            anyChanged = true;
          } else {
            const nextIdle = Math.max(0, Math.floor(entry.idle ?? 0)) + 1;
            if (nextIdle >= idleMonths) {
              const nextRank = halveBaseBuffRank(entry.rank);
              if (nextRank > 0) {
                nextBuffs[buffId] = {
                  rank: nextRank,
                  idle: 0,
                  monthLog: [],
                  decay: { from: entry.rank, to: nextRank },
                };
              }
            } else {
              nextBuffs[buffId] = {
                rank: entry.rank,
                idle: nextIdle,
                monthLog: [],
              };
            }
            anyChanged = true;
          }
        }
      }

      if (Object.keys(nextBuffs).length > 0) {
        updatedBase.buffs = nextBuffs;
      } else {
        delete updatedBase.buffs;
      }
    }

    if (hasTangVienLog && baseState.tangVien) {
      const hasStacks = Object.values(baseState.tangVien.stacks).some((v) => (v ?? 0) > 0);
      if (hasStacks) {
        updatedBase.tangVien = {
          stacks: { ...baseState.tangVien.stacks },
          monthLog: [],
        };
      } else {
        delete updatedBase.tangVien;
      }
      anyChanged = true;
    }

    nextBaseStates[sectorId] = updatedBase;
  }

  if (!anyChanged) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

// ---------------------------------------------------------------------------
// ITEM 4 — Apply in Battle
// ---------------------------------------------------------------------------

export interface ActiveBaseBuffSummaryItem {
  id: BaseBuffId;
  nameVi: string;
  nameEn: string;
  icon: string;
  rank: number;
  stats: Partial<Record<BaseBuffStatKey, number>>;
}

export interface BattleBaseBuffMods {
  sectorId: string;
  holderSide: CombatSide;
  maxHpPct: number;
  maxShieldPct: number;
  defPct: number;
  atkPct: number;
  evaPct: number;
  speedPct: number;
  shieldRegenPct: number;
  spStartPct: number;
  healPct: number;
  damageVsPiratePct: number;
  pirateCreditPct: number;
  extraShips: number;
  activeBuffs: ActiveBaseBuffSummaryItem[];
}

function doesBuffApplyToBattleKind(
  row: BaseBuffRowConfig,
  battleKind: BaseBuffBattleKind,
  isPirateBattle: boolean
): boolean {
  if (!row.kinds || row.kinds.length === 0) return true;
  if (isPirateBattle && row.kinds.includes('pirate')) return true;
  return row.kinds.includes(battleKind);
}

export function getBaseBuffMods(
  pilot: PilotAccount,
  sectorId: string | undefined | null,
  battleKind: BaseBuffBattleKind,
  baseBuffsCfg?: BaseBuffsConfig | null,
  isPirateBattle = battleKind === 'pirate',
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null
): BattleBaseBuffMods | null {
  if (!sectorId) return null;
  const baseState = pilot.baseStates?.[sectorId];
  if (!baseState) return null;
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);

  const holderSide: CombatSide = baseState.faction === 'allied' ? 'ally' : 'enemy';

  let maxHpPct = 0;
  let maxShieldPct = 0;
  let defPct = 0;
  let atkPct = 0;
  let evaPct = 0;
  let speedPct = 0;
  let shieldRegenPct = 0;
  let spStartPct = 0;
  let healPct = 0;
  let damageVsPiratePct = 0;
  let pirateCreditPct = 0;
  let extraShips = 0;
  const activeBuffs: ActiveBaseBuffSummaryItem[] = [];

  if (cfg.switchOn && baseState.buffs) {
    for (const row of cfg.buffs) {
      if (!row.enabled) continue;
      const entry = baseState.buffs[row.id];
      if (!entry || entry.rank <= 0) continue;
      if (!doesBuffApplyToBattleKind(row, battleKind, isPirateBattle)) continue;

    const rank = entry.rank;
    const stats: Partial<Record<BaseBuffStatKey, number>> = {};
    let contributes = false;

    for (const pr of row.perRank) {
      if (!Number.isFinite(pr.value) || pr.value <= 0) continue;
      if (pr.stat === 'shipsPer3Ranks') {
        const ships = Math.floor(rank / 3) * Math.floor(pr.value);
        if (ships > 0) {
          extraShips += ships;
          stats.shipsPer3Ranks = (stats.shipsPer3Ranks ?? 0) + ships;
          contributes = true;
        }
      } else {
        const total = Number((pr.value * rank).toFixed(4));
        if (total <= 0) continue;
        stats[pr.stat] = (stats[pr.stat] ?? 0) + total;
        switch (pr.stat) {
          case 'maxHpPct':
            maxHpPct += total;
            contributes = true;
            break;
          case 'maxShieldPct':
            maxShieldPct += total;
            contributes = true;
            break;
          case 'defPct':
            defPct += total;
            contributes = true;
            break;
          case 'atkPct':
            atkPct += total;
            contributes = true;
            break;
          case 'evaPct':
            evaPct += total;
            contributes = true;
            break;
          case 'speedPct':
            speedPct += total;
            contributes = true;
            break;
          case 'shieldRegenPct':
            shieldRegenPct += total;
            contributes = true;
            break;
          case 'spStartPct':
            spStartPct += total;
            contributes = true;
            break;
          case 'healPct':
            healPct += total;
            contributes = true;
            break;
          case 'damageVsPiratePct':
            damageVsPiratePct += total;
            if (isPirateBattle) contributes = true;
            break;
          case 'pirateCreditPct':
            pirateCreditPct += total;
            if (isPirateBattle) contributes = true;
            break;
        }
      }
    }

      if (contributes) {
        activeBuffs.push({
          id: row.id,
          nameVi: row.nameVi,
          nameEn: row.nameEn,
          icon: row.icon,
          rank,
          stats,
        });
      }
    }
  }

  // BR-7 ITEM 4: Fading DEF/EVA takeover buff for the holder side
  const takeoverBonus = getTakeoverBattleBonus(
    pilot,
    sectorId,
    baseCaptureCfg
  );
  if (takeoverBonus && (takeoverBonus.defPct > 0 || takeoverBonus.evaPct > 0)) {
    defPct += takeoverBonus.defPct;
    evaPct += takeoverBonus.evaPct;
    activeBuffs.push({
      id: 'takeover',
      nameVi: 'Tiếp quản - Phòng thủ',
      nameEn: 'Takeover - Defense',
      icon: 'shield_lock',
      rank: 0,
      stats: {
        ...(takeoverBonus.defPct > 0 ? { defPct: takeoverBonus.defPct } : {}),
        ...(takeoverBonus.evaPct > 0 ? { evaPct: takeoverBonus.evaPct } : {}),
      },
    });
  }

  if (activeBuffs.length === 0) return null;

  return {
    sectorId,
    holderSide,
    maxHpPct,
    maxShieldPct,
    defPct,
    atkPct,
    evaPct,
    speedPct,
    shieldRegenPct,
    spStartPct,
    healPct,
    damageVsPiratePct,
    pirateCreditPct,
    extraShips,
    activeBuffs,
  };
}

function formatNum(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(1)));
}

export function formatBuffStatEffects(
  perRank: BaseBuffStatPerRank[],
  rank: number,
  lang: 'vi' | 'en' = 'vi',
  opts?: { filterPirateOnly?: boolean; isPirateBattle?: boolean }
): string {
  const parts: string[] = [];
  for (const pr of perRank) {
    if (!Number.isFinite(pr.value) || pr.value <= 0) continue;
    if (
      opts?.filterPirateOnly &&
      !opts.isPirateBattle &&
      (pr.stat === 'damageVsPiratePct' || pr.stat === 'pirateCreditPct')
    ) {
      continue;
    }
    if (pr.stat === 'shipsPer3Ranks') {
      const ships = Math.floor(rank / 3) * Math.floor(pr.value);
      if (ships > 0) {
        parts.push(
          lang === 'en'
            ? `+${ships} ${ships === 1 ? 'ship' : 'ships'}`
            : `+${ships} tàu`
        );
      } else if (!opts?.filterPirateOnly) {
        parts.push(lang === 'en' ? '+0 ships (R3: +1)' : '+0 tàu (R3: +1)');
      }
      continue;
    }
    const v = formatNum(pr.value * rank);
    switch (pr.stat) {
      case 'maxHpPct':
        parts.push(`+${v}% HP`);
        break;
      case 'maxShieldPct':
        parts.push(lang === 'en' ? `+${v}% shield` : `+${v}% khiên`);
        break;
      case 'defPct':
        parts.push(`+${v}% DEF`);
        break;
      case 'atkPct':
        parts.push(lang === 'en' ? `+${v}% ATK` : `+${v}% công`);
        break;
      case 'evaPct':
        parts.push(lang === 'en' ? `+${v}% EVA` : `+${v}% né`);
        break;
      case 'shieldRegenPct':
        parts.push(
          lang === 'en' ? `+${v}% shield regen` : `+${v}% hồi khiên`
        );
        break;
      case 'spStartPct':
        parts.push(
          lang === 'en' ? `+${v}% starting SP` : `+${v}% SP đầu trận`
        );
        break;
      case 'healPct':
        parts.push(lang === 'en' ? `+${v}% heal` : `+${v}% hồi phục`);
        break;
      case 'speedPct':
        parts.push(lang === 'en' ? `+${v}% speed` : `+${v}% tốc độ`);
        break;
      case 'damageVsPiratePct':
        parts.push(
          lang === 'en' ? `+${v}% ATK vs pirates` : `+${v}% công vs cướp biển`
        );
        break;
      case 'pirateCreditPct':
        parts.push(
          lang === 'en' ? `+${v}% pirate Credits` : `+${v}% Credit cướp biển`
        );
        break;
    }
  }
  return parts.join(', ');
}

export function formatBaseBuffBattleLogDetails(
  mods: BattleBaseBuffMods,
  baseBuffsCfg?: BaseBuffsConfig | null,
  lang: 'vi' | 'en' = 'vi',
  isPirateBattle = false
): string {
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);
  const segments: string[] = [];
  for (const item of mods.activeBuffs) {
    if (item.id === 'takeover') {
      const label = lang === 'en' ? item.nameEn : item.nameVi;
      const eff = formatTakeoverEffectText(
        item.stats.defPct ?? 0,
        item.stats.evaPct ?? 0,
        lang
      );
      if (eff) {
        segments.push(`[${label}] ${eff}`);
      }
      continue;
    }
    const row = getBaseBuffRow(cfg, item.id);
    if (!row) continue;
    const label = lang === 'en' ? row.nameEn : row.nameVi;
    const eff = formatBuffStatEffects(row.perRank, item.rank, lang, {
      filterPirateOnly: true,
      isPirateBattle,
    });
    if (!eff) continue;
    segments.push(`[${label} R${item.rank}] ${eff}`);
  }
  return segments.join(' · ');
}

export function formatBaseBuffBattleLogText(
  sectorName: string,
  mods: BattleBaseBuffMods,
  baseBuffsCfg?: BaseBuffsConfig | null,
  lang: 'vi' | 'en' = 'vi',
  isPirateBattle = false
): string {
  const details = formatBaseBuffBattleLogDetails(
    mods,
    baseBuffsCfg,
    lang,
    isPirateBattle
  );
  if (!details) return '';
  return `${sectorName}: ${details}`;
}

// ---------------------------------------------------------------------------
// ITEM 5 — Read Helpers for BR-6 UI
// ---------------------------------------------------------------------------

export interface BaseBuffViewRow {
  id: BaseBuffId;
  name: string;
  icon: string;
  rank: number;
  effectText: string;
  reasonText: string;
}

function buildReasonText(
  entry: BaseBuffStateEntry,
  lang: 'vi' | 'en'
): string {
  const log = Array.isArray(entry.monthLog) ? entry.monthLog : [];
  const decay = entry.decay;

  if (log.length === 0) {
    if (decay && decay.from > 0) {
      return lang === 'en'
        ? `Decayed R${decay.from}->R${decay.to} from last month`
        : `Giảm R${decay.from}->R${decay.to} từ tháng trước`;
    }
    return lang === 'en' ? 'Carried from last month' : 'Giữ từ tháng trước';
  }

  const prefix =
    decay && decay.from > 0 ? `[R${decay.from}->R${decay.to}] ` : '';

  const battleEntries: BaseBuffMonthLogEntry[] = [];
  let siegeDelta = 0;
  let chiVienCount = 0;
  let aidCount = 0;
  let neighbourLostCount = 0;

  for (const item of log) {
    if (
      item.source === 'player' ||
      item.source === 'npc_clash' ||
      item.source === 'raid' ||
      item.source === 'pirate' ||
      item.source === 'auto'
    ) {
      battleEntries.push(item);
    } else if (item.source === 'siege') {
      siegeDelta += Math.max(0, item.delta);
    } else if (item.source === 'chi_vien') {
      chiVienCount += 1;
    } else if (item.source === 'aid') {
      aidCount += 1;
    } else if (item.source === 'neighbour_lost') {
      neighbourLostCount += 1;
    }
  }

  const parts: string[] = [];

  if (battleEntries.length > 0) {
    const outcomes = new Set(
      battleEntries.map((e) => e.outcome).filter((o): o is BaseBuffOutcome => Boolean(o))
    );
    const total = battleEntries.length;
    let header: string;
    if (outcomes.size === 1) {
      const only = Array.from(outcomes)[0];
      if (only === 'win') {
        header =
          lang === 'en'
            ? `Won ${total} ${total === 1 ? 'battle' : 'battles'}`
            : `Thắng ${total} trận`;
      } else if (only === 'lose') {
        header =
          lang === 'en'
            ? `Lost ${total} ${total === 1 ? 'battle' : 'battles'}`
            : `Thua ${total} trận`;
      } else {
        header =
          lang === 'en'
            ? `Draw/retreat ${total} ${total === 1 ? 'battle' : 'battles'}`
            : `Hòa/rút ${total} trận`;
      }
    } else {
      header =
        lang === 'en'
          ? `${total} ${total === 1 ? 'battle' : 'battles'}`
          : `${total} trận`;
    }

    const bySource: Partial<
      Record<'player' | 'npc_clash' | 'raid' | 'pirate' | 'auto', number>
    > = {};
    for (const e of battleEntries) {
      const s = e.source as 'player' | 'npc_clash' | 'raid' | 'pirate' | 'auto';
      bySource[s] = (bySource[s] ?? 0) + 1;
    }
    const sourceOrder: Array<
      'player' | 'npc_clash' | 'raid' | 'pirate' | 'auto'
    > = ['player', 'npc_clash', 'raid', 'pirate', 'auto'];
    const sourceParts: string[] = [];
    for (const s of sourceOrder) {
      const count = bySource[s] ?? 0;
      if (count <= 0) continue;
      if (s === 'player') {
        sourceParts.push(
          lang === 'en'
            ? `${count} commander ${count === 1 ? 'battle' : 'battles'}`
            : `${count} trận chỉ huy đánh`
        );
      } else if (s === 'npc_clash') {
        sourceParts.push(
          lang === 'en'
            ? `${count} NPC ${count === 1 ? 'skirmish' : 'skirmishes'}`
            : `${count} trận NPC giao tranh`
        );
      } else if (s === 'raid') {
        sourceParts.push(
          lang === 'en'
            ? `${count} ${count === 1 ? 'raid' : 'raids'}`
            : `${count} trận tập kích`
        );
      } else if (s === 'pirate') {
        sourceParts.push(
          lang === 'en'
            ? `${count} pirate ${count === 1 ? 'battle' : 'battles'}`
            : `${count} trận cướp biển`
        );
      } else if (s === 'auto') {
        sourceParts.push(
          lang === 'en'
            ? `${count} auto ${count === 1 ? 'mission' : 'missions'}`
            : `${count} trận tự điều quân`
        );
      }
    }
    parts.push(
      sourceParts.length > 0 ? `${header}: ${sourceParts.join(', ')}` : header
    );
  }

  if (siegeDelta > 0) {
    parts.push(
      lang === 'en'
        ? `Siege HP lost (+${siegeDelta})`
        : `Hư hại công thành (+${siegeDelta})`
    );
  }
  if (chiVienCount > 0) {
    parts.push(
      lang === 'en'
        ? `${chiVienCount} reinforcement ${chiVienCount === 1 ? 'delivery' : 'deliveries'}`
        : `${chiVienCount} lần chi viện`
    );
  }
  if (aidCount > 0) {
    parts.push(
      lang === 'en'
        ? `${aidCount} national aid ${aidCount === 1 ? 'transfer' : 'transfers'}`
        : `${aidCount} lần viện trợ quốc gia`
    );
  }
  if (neighbourLostCount > 0) {
    parts.push(
      lang === 'en'
        ? `${neighbourLostCount} neighbour ${neighbourLostCount === 1 ? 'base' : 'bases'} lost`
        : `${neighbourLostCount} căn cứ lân cận thất thủ`
    );
  }

  return `${prefix}${parts.join('; ')}`;
}

export function getBaseBuffView(
  pilot: PilotAccount,
  sectorId: string,
  lang: 'vi' | 'en' = 'vi',
  baseBuffsCfg?: BaseBuffsConfig | null,
  baseCaptureCfg?: Partial<BaseCaptureConfig> | null
): BaseBuffViewRow[] {
  const baseState = pilot.baseStates?.[sectorId];
  if (!baseState) return [];
  const cfg = sanitizeBaseBuffsConfig(baseBuffsCfg);

  const rows: BaseBuffViewRow[] = [];
  if (cfg.switchOn && baseState.buffs) {
    for (const row of cfg.buffs) {
      if (!row.enabled) continue;
      const entry = baseState.buffs[row.id];
      if (!entry || entry.rank <= 0) continue;
      rows.push({
        id: row.id,
        name: lang === 'en' ? row.nameEn : row.nameVi,
        icon: row.icon,
        rank: entry.rank,
        effectText: formatBuffStatEffects(row.perRank, entry.rank, lang),
        reasonText: buildReasonText(entry, lang),
      });
    }
  }

  // BR-7 ITEM 4: Include takeover fading DEF/EVA row when active with >0 effect
  const takeoverBonus = getTakeoverBattleBonus(
    pilot,
    sectorId,
    baseCaptureCfg
  );
  if (takeoverBonus && (takeoverBonus.defPct > 0 || takeoverBonus.evaPct > 0)) {
    rows.push({
      id: 'takeover',
      name: lang === 'en' ? 'Takeover - Defense' : 'Tiếp quản - Phòng thủ',
      icon: 'shield_lock',
      rank: 0,
      effectText: formatTakeoverEffectText(
        takeoverBonus.defPct,
        takeoverBonus.evaPct,
        lang
      ),
      reasonText:
        lang === 'en'
          ? `Takeover in progress (${takeoverBonus.daysLeft} days left)`
          : `Đang tiếp quản (còn ${takeoverBonus.daysLeft} ngày)`,
    });
  }

  // TANGVIEN-1 ITEM 3: Include Tăng viện row(s) in existing base buff list display path
  const tvCfg = sanitizeTangVienConfig(cfg.tangVien);
  if (cfg.switchOn && tvCfg.enabled && tvCfg.maxStacks > 0 && baseState.tangVien) {
    let emittedTangVien = 0;
    for (const side of TANG_VIEN_SIDE_ORDER) {
      const stacks = getTangVienStacks(pilot, sectorId, side, cfg);
      if (stacks <= 0) continue;
      const minG = stacks * tvCfg.gearMin;
      const maxG = stacks * tvCfg.gearMax;
      const effectText =
        minG === maxG ? `+${minG} GEAR` : `+${minG}~${maxG} GEAR`;
      const rowId: BaseBuffId =
        emittedTangVien === 0 ? BASE_BUFF_IDS.TANG_VIEN : `tang_vien_${side}`;
      emittedTangVien += 1;
      rows.push({
        id: rowId,
        name: lang === 'en' ? 'Reinforcements' : 'Tăng viện',
        icon: 'group_add',
        rank: stacks,
        effectText,
        reasonText: formatTangVienReasonText(
          side,
          baseState.tangVien.monthLog,
          stacks,
          lang
        ),
      });
    }
  }

  return rows;
}

export function formatTangVienReasonText(
  side: TangVienSide,
  monthLog: readonly BaseTangVienLogEntry[],
  stacks: number,
  lang: 'vi' | 'en' = 'vi'
): string {
  const sideLabel =
    lang === 'en'
      ? side === 'pirate'
        ? 'Pirates'
        : side === 'allied'
          ? 'Allies'
          : 'Enemy'
      : side === 'pirate'
        ? 'cướp biển'
        : side === 'allied'
          ? 'phe ta'
          : 'địch';
  const buffLabel = lang === 'en' ? 'Reinforcements' : 'Tăng viện';
  const entries = (Array.isArray(monthLog) ? monthLog : []).filter(
    (e) => e.winnerSide === side && e.delta > 0
  );
  if (entries.length === 0) {
    return `${sideLabel} +${stacks} ${buffLabel}`;
  }

  type KindKey = 'patrol' | 'pirate' | 'raid' | 'npc_clash' | 'defend' | 'assault' | 'mission' | 'other';
  const counts = new Map<KindKey, number>();
  let totalDelta = 0;
  for (const e of entries) {
    totalDelta += e.delta;
    let key: KindKey = 'other';
    if (e.battleKind === 'pirate' || e.source === 'pirate') key = 'pirate';
    else if (e.battleKind === 'patrol') key = 'patrol';
    else if (e.source === 'raid') key = 'raid';
    else if (e.source === 'npc_clash') key = 'npc_clash';
    else if (e.battleKind === 'defend') key = 'defend';
    else if (e.battleKind === 'assault') key = 'assault';
    else if (e.battleKind === 'mission') key = 'mission';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const labelFor = (key: KindKey, count: number): string => {
    if (lang === 'en') {
      switch (key) {
        case 'patrol':
          return `${count} patrol ${count === 1 ? 'battle' : 'battles'}`;
        case 'pirate':
          return `${count} pirate ${count === 1 ? 'battle' : 'battles'}`;
        case 'raid':
          return `${count} ${count === 1 ? 'raid' : 'raids'}`;
        case 'npc_clash':
          return `${count} ${count === 1 ? 'skirmish' : 'skirmishes'}`;
        case 'defend':
          return `${count} defense ${count === 1 ? 'battle' : 'battles'}`;
        case 'assault':
          return `${count} assault ${count === 1 ? 'battle' : 'battles'}`;
        case 'mission':
          return `${count} mission ${count === 1 ? 'battle' : 'battles'}`;
        default:
          return `${count} ${count === 1 ? 'battle' : 'battles'}`;
      }
    }
    switch (key) {
      case 'patrol':
        return `${count} trận tuần tra`;
      case 'pirate':
        return `${count} trận cướp biển`;
      case 'raid':
        return `${count} trận tập kích`;
      case 'npc_clash':
        return `${count} trận giao tranh`;
      case 'defend':
        return `${count} trận phòng thủ`;
      case 'assault':
        return `${count} trận công kích`;
      case 'mission':
        return `${count} trận nhiệm vụ`;
      default:
        return `${count} trận`;
    }
  };

  const parts: string[] = [];
  for (const [k, c] of counts.entries()) {
    parts.push(labelFor(k, c));
  }
  const shownGain = Math.min(stacks, Math.max(1, totalDelta));
  if (lang === 'en') {
    return `Lost ${parts.join(', ')}: ${sideLabel} +${shownGain} ${buffLabel}`;
  }
  return `Thua ${parts.join(', ')}: ${sideLabel} +${shownGain} ${buffLabel}`;
}

export function getSectorDisplayNameForBuffLog(sectorId: string): string {
  return getMapNodeById(sectorId)?.name ?? sectorId;
}
