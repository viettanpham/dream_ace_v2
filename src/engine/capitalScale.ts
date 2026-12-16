import { DEFAULT_BASE_BUILDINGS } from '../data/baseBuildings';
import type {
  BaseLifeConfig,
  BaseLifeState,
  BaseType,
} from '../types/game';
import {
  DEFAULT_BASE_LIFE_CAPITAL_SCALE,
  DEFAULT_BASE_LIFE_CONFIG,
  getTierPopCap,
  sanitizeCapitalScaleConfig,
} from './baseLifeConfig';
import { getBaseMk } from './baseTypes';

export type CapitalScaleLifeSlice = Pick<BaseLifeState, 'buildings'> &
  Partial<Pick<BaseLifeState, 'tier' | 'capitalScaled' | 'mkFloor'>>;

/**
 * CAPITAL-1a: Returns the capital's absolute storage capacity (supply / materials)
 * reserved for the storage buildings of PHẦN 2.
 * No storage amount exists yet (the supply % bar is unchanged), so this helper is
 * exported for future PHẦN 2 consumers with no other runtime effect today.
 */
export function getCapitalStorageCap(
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  return sanitizeCapitalScaleConfig(cfg.capitalScale).storageCap;
}

/**
 * CAPITAL-1a: Returns true ONLY when capitalScale is enabled, baseType is 'capital',
 * and life.capitalScaled === true (set at world creation or via applyCapitalScaleToCurrentWorld).
 */
export function isCapitalScaled(
  life: Partial<Pick<BaseLifeState, 'capitalScaled'>> | null | undefined,
  baseType: BaseType | null | undefined,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): boolean {
  const cs = sanitizeCapitalScaleConfig(cfg.capitalScale);
  return cs.enabled && baseType === 'capital' && life?.capitalScaled === true;
}

/**
 * CAPITAL-1a: Maximum MK index achievable from building `mo_rong` in the current catalog.
 */
export function getCapitalMkMax(
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const catalog =
    cfg.buildings?.catalog && cfg.buildings.catalog.length > 0
      ? cfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const moRong = catalog.find((b) => b.id === 'mo_rong');
  if (!moRong || !Number.isFinite(moRong.maxLevel)) {
    return 0;
  }
  return Math.max(0, Math.floor(moRong.maxLevel));
}

/**
 * CAPITAL-1a: MK floor for newly created scaled capitals = max(0, getCapitalMkMax(cfg) - mkBelowMax).
 */
export function getCapitalMkFloor(
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const cs = sanitizeCapitalScaleConfig(cfg.capitalScale);
  return Math.max(0, getCapitalMkMax(cfg) - Math.max(0, Math.floor(cs.mkBelowMax)));
}

/**
 * CAPITAL-1a: Build slot limit for a base.
 * - Scaled capital: min(slotMax, max(tiers[].slots) * slotMult).
 * - Otherwise (unscaled capital or non-capital): today's rule
 *   (capital keeps tier-5 slots; non-capital uses effective tier slots).
 */
export function getBaseBuildSlots(
  life: CapitalScaleLifeSlice | null | undefined,
  baseType: BaseType,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG
): number {
  const tiers = cfg.tiers ?? DEFAULT_BASE_LIFE_CONFIG.tiers;
  if (tiers.length === 0) return 0;

  if (isCapitalScaled(life, baseType, cfg)) {
    const cs = sanitizeCapitalScaleConfig(cfg.capitalScale);
    let maxTierSlots = 0;
    for (const row of tiers) {
      if (row && Number.isFinite(row.slots)) {
        maxTierSlots = Math.max(maxTierSlots, Math.max(0, Math.round(row.slots)));
      }
    }
    const scaled = Math.round(maxTierSlots * cs.slotMult);
    return Math.max(0, Math.min(cs.slotMax, scaled));
  }

  const tierCap = Math.min(5, tiers.length);
  const effectiveTier =
    baseType === 'capital'
      ? tierCap
      : Math.max(1, Math.min(tierCap, getBaseMk(life, baseType) + 1));
  const tierIdx = Math.max(0, Math.min(tiers.length - 1, effectiveTier - 1));
  return Math.max(0, Math.round(tiers[tierIdx]?.slots ?? 0));
}

/**
 * CAPITAL-1a: Effective population cap for a base.
 * - Scaled capital: min(popCap, round(popCap * popCapMultPct / 100)).
 *   (So +popCapPct buildings like Khu dân cư never exceed capitalScale.popCap,
 *    while penalties < 100% still reduce it.)
 * - Otherwise: today's formula = max(1, round(tierPopCap * popCapMultPct / 100)).
 */
export function getBaseEffectivePopCap(
  life: CapitalScaleLifeSlice | null | undefined,
  baseType: BaseType,
  cfg: BaseLifeConfig = DEFAULT_BASE_LIFE_CONFIG,
  popCapMultPct = 100
): number {
  const safeMultPct = Number.isFinite(popCapMultPct) ? Math.max(0, popCapMultPct) : 100;

  if (isCapitalScaled(life, baseType, cfg)) {
    const cs = sanitizeCapitalScaleConfig(cfg.capitalScale);
    const baseCap = Math.max(0, cs.popCap);
    const scaled = Math.round(baseCap * (safeMultPct / 100));
    return Math.max(1, Math.min(baseCap, scaled));
  }

  const tiers = cfg.tiers ?? DEFAULT_BASE_LIFE_CONFIG.tiers;
  const tierCap = Math.min(5, Math.max(1, tiers.length));
  const effectiveTier = Math.max(1, Math.min(tierCap, getBaseMk(life, baseType) + 1));
  const tierRow = tiers[effectiveTier - 1] ?? tiers[0];
  const basePopCap = tierRow ? getTierPopCap(cfg, tierRow) : 1;
  return Math.max(1, Math.round(basePopCap * (safeMultPct / 100)));
}

export { DEFAULT_BASE_LIFE_CAPITAL_SCALE };
