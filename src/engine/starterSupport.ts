import type { GameEvent, StarterSupportConfig } from '../types/game';

export const SYS_STARTER_SUPPORT_EVENT_ID = 'sys_starter_support';
export const STARTER_SUPPORT_MAX_NUM = 999_999_999;

export const DEFAULT_STARTER_SUPPORT_CONFIG: StarterSupportConfig = {
  enabled: true,
  lossHpRatio: 2,
  winExpRatio: 0.5,
  baseLevel: 30,
  worldLevel: 50,
  worldLevelPct: 50,
  includeRetreat: true,
};

export function cloneStarterSupportConfig(
  cfg: StarterSupportConfig = DEFAULT_STARTER_SUPPORT_CONFIG
): StarterSupportConfig {
  return { ...cfg };
}

function clampNonNeg(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(STARTER_SUPPORT_MAX_NUM, n));
}

export function sanitizeStarterSupportConfig(
  raw?: unknown
): StarterSupportConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneStarterSupportConfig(DEFAULT_STARTER_SUPPORT_CONFIG);
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled:
      typeof obj.enabled === 'boolean'
        ? obj.enabled
        : DEFAULT_STARTER_SUPPORT_CONFIG.enabled,
    lossHpRatio: clampNonNeg(
      obj.lossHpRatio,
      DEFAULT_STARTER_SUPPORT_CONFIG.lossHpRatio
    ),
    winExpRatio: clampNonNeg(
      obj.winExpRatio,
      DEFAULT_STARTER_SUPPORT_CONFIG.winExpRatio
    ),
    baseLevel: clampNonNeg(
      obj.baseLevel,
      DEFAULT_STARTER_SUPPORT_CONFIG.baseLevel
    ),
    worldLevel: clampNonNeg(
      obj.worldLevel,
      DEFAULT_STARTER_SUPPORT_CONFIG.worldLevel
    ),
    worldLevelPct: clampNonNeg(
      obj.worldLevelPct,
      DEFAULT_STARTER_SUPPORT_CONFIG.worldLevelPct
    ),
    includeRetreat:
      typeof obj.includeRetreat === 'boolean'
        ? obj.includeRetreat
        : DEFAULT_STARTER_SUPPORT_CONFIG.includeRetreat,
  };
}

export function getStarterSupportMaxLevel(
  cfg?: Partial<StarterSupportConfig> | null,
  worldLevelOverride?: number
): number {
  const c = sanitizeStarterSupportConfig(cfg);
  if (!c.enabled) return 0;
  const effectiveWorldLevel =
    typeof worldLevelOverride === 'number' && Number.isFinite(worldLevelOverride)
      ? Math.max(0, worldLevelOverride)
      : c.worldLevel;
  const maxLv = Math.floor(
    c.baseLevel + (effectiveWorldLevel * c.worldLevelPct) / 100
  );
  return maxLv > 0 ? maxLv : 0;
}

export function isStarterSupportActive(
  cfg: Partial<StarterSupportConfig> | null | undefined,
  gearLevel: number,
  worldLevelOverride?: number
): boolean {
  const c = sanitizeStarterSupportConfig(cfg);
  if (!c.enabled) return false;
  const maxLevel = getStarterSupportMaxLevel(c, worldLevelOverride);
  if (maxLevel <= 0) return false;
  const safeGearLevel = Number.isFinite(gearLevel) ? gearLevel : 0;
  return safeGearLevel < maxLevel;
}

export interface StarterSupportExpInput {
  hpLost: number;
  won: boolean;
  retreated?: boolean;
  winExp: number;
}

export interface StarterSupportExpResult {
  hpLost: number;
  lossPart: number;
  winPart: number;
  total: number;
}

export function computeStarterSupportExp(
  input: StarterSupportExpInput,
  cfg?: Partial<StarterSupportConfig> | null
): StarterSupportExpResult {
  const c = sanitizeStarterSupportConfig(cfg);
  const safeHpLost =
    Number.isFinite(input.hpLost) && input.hpLost > 0 ? input.hpLost : 0;
  if (!c.enabled || (input.retreated && !c.includeRetreat)) {
    return {
      hpLost: safeHpLost,
      lossPart: 0,
      winPart: 0,
      total: 0,
    };
  }
  const safeWinExp =
    Number.isFinite(input.winExp) && input.winExp > 0 ? input.winExp : 0;
  const lossPart = Math.max(0, Math.round(safeHpLost * c.lossHpRatio));
  const winPart = input.won
    ? Math.max(0, Math.round(safeWinExp * c.winExpRatio))
    : 0;
  return {
    hpLost: safeHpLost,
    lossPart,
    winPart,
    total: lossPart + winPart,
  };
}

export function buildStarterSupportEvent(
  cfg: Partial<StarterSupportConfig> | null | undefined,
  gearLevel: number,
  worldLevelOverride?: number
): GameEvent | null {
  if (!isStarterSupportActive(cfg, gearLevel, worldLevelOverride)) return null;
  const maxLevel = getStarterSupportMaxLevel(cfg, worldLevelOverride);
  return {
    id: SYS_STARTER_SUPPORT_EVENT_ID,
    nameVi: 'Hỗ trợ chiến binh VSS',
    nameEn: 'VSS Warrior Support',
    descriptionVi: `Hỗ trợ từ liên minh dành cho các chiến binh phi công VSS mầm non. Mỗi trận nhận thêm EXP theo máu tàu bị mất; thắng nhận thêm EXP. Khi thua cũng nhận được một ít từ quy trình bảo vệ phi công của liên minh VSS. Hỗ trợ tới khi chỉ huy trưởng thành ở cấp ${maxLevel}.`,
    descriptionEn: `Alliance support for rookie VSS pilot warriors. Gain bonus EXP each battle based on ship HP lost; win to earn extra EXP. Even on defeat, a portion is still granted by the VSS Alliance pilot protection protocol. Support lasts until the commander matures at level ${maxLevel}.`,
    iconId: 'EV08',
    enabled: true,
    modifiers: [],
    scope: 'global',
    duration: { kind: 'untilOff' },
    createdBy: 'sys',
    priority: 90,
    layer: 'nation',
    faction: 'allied',
    trigger: 'auto',
  };
}

