import type {
  BaseLifeBuildingDef,
  BaseLifeBuildingEffects,
  BaseLifeConfig,
  BaseLifePrebuiltByTier,
  BuildingCategory,
  BuildingEffectFormula,
  BuildingJobGroup,
  NationPolicyEffect,
} from '../types/game';

export const DEFAULT_BUILDING_MAX_LEVEL = 15;
export const DEFAULT_BUILDING_COST_GROWTH_PCT = 25;
export const DEFAULT_BUILDING_NM_PER_BAC = 1000;
export const DEFAULT_BUILDING_WP_PER_BAC = 50;
export const DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL = 1;
export const BUILDING_MAX_AMOUNT = 999_999_999;

export const CORE_BUILDING_IDS: readonly string[] = [
  'khu_dan_cu',
  'cho',
  'trung_tam_chi_huy',
];

const VALID_BUILDING_CATEGORIES: ReadonlySet<BuildingCategory> = new Set([
  'core',
  'economy',
  'welfare',
  'military',
  'logistics',
  'capital',
  'sub',
]);

const VALID_BUILDING_JOB_GROUPS: ReadonlySet<BuildingJobGroup> = new Set([
  'mining',
  'industry',
  'trade',
  'service',
  'leisure',
  'research',
  'military',
]);

export const DEFAULT_BASE_BUILDINGS: readonly BaseLifeBuildingDef[] = [
  {
    id: 'khu_dan_cu',
    nameVi: 'Khu dân cư',
    nameEn: 'Residential District',
    category: 'core',
    namesByBac: [
      'Khu dân cư',
      'Khu dân cư',
      'Khu dân cư',
      'Khu nhà ở cao cấp',
      'Khu nhà ở cao cấp',
    ],
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { popCapPct: 20 },
      { popCapPct: 40 },
      { popCapPct: 60 },
    ],
    effects: [{ key: 'popCapPct', atL1: 20, perLevel: 20, perBac: 0 }],
  },
  {
    id: 'ben_tau',
    nameVi: 'Xưởng sửa chữa',
    nameEn: 'Repair Yard',
    category: 'logistics',
    jobGroup: 'service',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { repairFeePct: -20, repairDays: -1 },
      { repairFeePct: -40, repairDays: -2 },
      { repairFeePct: -60, repairDays: -3 },
    ],
    effects: [
      { key: 'repairFeePct', atL1: -20, perLevel: -2, perBac: 0 },
      { key: 'repairDays', atL1: -1, perLevel: 0, perBac: -1 },
    ],
  },
  {
    id: 'kho_tiep_te',
    nameVi: 'Kho tiếp tế',
    nameEn: 'Supply Depot',
    category: 'logistics',
    namesByBac: [
      'Kho lớn',
      'Kho lớn',
      'Mega storage',
      'Mega storage',
      'Giga storage',
    ],
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { supplyDecayPct: -20 },
      { supplyDecayPct: -40 },
      { supplyDecayPct: -60 },
    ],
    effects: [
      { key: 'supplyDecayPct', atL1: -20, perLevel: -2, perBac: 0 },
      { key: 'supplyCapPlus', atL1: 0, perLevel: 5, perBac: 0 },
    ],
  },
  {
    id: 'mo_rong',
    nameVi: 'Mở rộng căn cứ',
    nameEn: 'Base Expansion',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    notForCapital: false,
    costByLevel: [
      3000, 6000, 12000, 18000, 24000, 30000, 36000, 42000, 48000, 54000, 60000,
      66000, 72000, 78000, 84000,
    ],
    effectsByLevel: Array.from({ length: 15 }, () => ({})),
  },
  {
    id: 'doanh_trai',
    nameVi: 'Doanh trại tự do',
    nameEn: 'Free Barracks',
    category: 'military',
    jobGroup: 'military',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 2500,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [2500, 5000, 7500, 10000, 12500],
    effectsByLevel: [
      { supportBarracks: 1 },
      { supportBarracks: 2 },
      { supportBarracks: 3 },
      { supportBarracks: 4 },
      { supportBarracks: 5 },
    ],
    effects: [{ key: 'supportBarracks', atL1: 1, perLevel: 1, perBac: 0 }],
  },
  {
    id: 'ben_gear_du_phong',
    nameVi: 'Bến GEAR dự phòng',
    nameEn: 'Spare GEAR Dock',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    notForCapital: false,
    costByLevel: [
      3000, 6000, 12000, 18000, 24000, 30000, 36000, 42000, 48000, 54000,
      60000, 66000, 72000, 78000, 84000,
    ],
    effectsByLevel: Array.from({ length: 15 }, (_, idx) => ({
      spareGearSlots: idx + 1,
    })),
  },
  {
    id: 'cong_phu_khong_gian',
    nameVi: 'Cổng phụ không gian',
    nameEn: 'Subspace Aux Gate',
    maxLevel: 1,
    minTier: 1,
    capitalOnly: false,
    notForCapital: false,
    costByLevel: [20000],
    effectsByLevel: [{ subGate: 1 }],
  },
  {
    id: 'cho',
    nameVi: 'Chợ',
    nameEn: 'Market',
    category: 'core',
    jobGroup: 'trade',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 3000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [],
    effectsByLevel: [],
    effects: [{ key: 'marketTaxPct', atL1: 2, perLevel: 2, perBac: 0 }],
  },
  {
    id: 'trung_tam_chi_huy',
    nameVi: 'Trung tâm chỉ huy',
    nameEn: 'Command Center',
    category: 'core',
    jobGroup: 'service',
    maxLevel: 15,
    minTier: 1,
    capitalOnly: false,
    costL1: 4000,
    costGrowthPct: DEFAULT_BUILDING_COST_GROWTH_PCT,
    nmPerBac: DEFAULT_BUILDING_NM_PER_BAC,
    wpPerBac: DEFAULT_BUILDING_WP_PER_BAC,
    jobsPctPerLevel: DEFAULT_BUILDING_JOBS_PCT_PER_LEVEL,
    costByLevel: [],
    effectsByLevel: [],
    effects: [
      { key: 'buildQueuePlus', atL1: 0, perLevel: 0, perBac: 1 },
      { key: 'managerSeatsPlus', atL1: 0, perLevel: 0, perBac: 0.5 },
    ],
  },
];

export const SUB_GATE_BUILDING_ID = 'cong_phu_khong_gian';

export const DEFAULT_PREBUILT_BY_TIER: BaseLifePrebuiltByTier = {
  '1': ['khu_dan_cu'],
  '2': ['khu_dan_cu', 'ben_tau'],
  '3': ['khu_dan_cu', 'ben_tau', 'kho_tiep_te'],
  '4': ['khu_dan_cu', 'ben_tau', 'kho_tiep_te'],
  '5': ['khu_dan_cu', 'ben_tau', 'kho_tiep_te'],
};

const BUILDING_EFFECT_KEYS: readonly (keyof BaseLifeBuildingEffects)[] = [
  'popCapPct',
  'repairFeePct',
  'repairDays',
  'repairDaysMinus',
  'supplyDecayPct',
  'supplyCapPlus',
  'tierUp',
  'supportBarracks',
  'supportSlots',
  'spareGearSlots',
  'incomePct',
  'popGrowthPct',
  'attractionPct',
  'garrisonCapPlus',
  'chiVienPct',
  'tensionRatePct',
  'defPct',
  'enemyShipPct',
  'shieldPctBoth',
  'siegeShieldRegenPct',
  'siegeShieldMaxPct',
  'siegeHpPlus',
  'managerSeatsPlus',
  'buildQueuePlus',
  'marketTaxPct',
  'subGate',
];

export function getBuildingBac(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.max(1, Math.ceil(safeLevel / 3));
}

export function getBuildingDisplayName(
  def: Pick<BaseLifeBuildingDef, 'nameVi' | 'namesByBac'>,
  level = 1
): string {
  const bac = getBuildingBac(level);
  const byBac = Array.isArray(def.namesByBac) ? def.namesByBac[bac - 1] : undefined;
  if (typeof byBac === 'string' && byBac.trim().length > 0) {
    return byBac.trim();
  }
  return def.nameVi;
}

export function getBuildingEffectFormulaValue(
  formula: Pick<BuildingEffectFormula, 'atL1' | 'perLevel' | 'perBac'>,
  level: number
): number {
  const L = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const b = getBuildingBac(L);
  const atL1 = Number.isFinite(formula.atL1) ? formula.atL1 : 0;
  const perLevel = Number.isFinite(formula.perLevel) ? formula.perLevel : 0;
  const perBac = Number.isFinite(formula.perBac) ? formula.perBac : 0;
  return atL1 + perLevel * (L - 1) + perBac * (b - 1);
}

/**
 * Resolves all effect rows `{ key, value }` of a building at `level` (1-indexed).
 * - If `effectsByLevel` covers `level` (`level <= effectsByLevel.length`), returns those exact values unchanged.
 * - If `level > effectsByLevel.length` and `effectsByLevel.length > 0`, starts from the last array value
 *   and continues by `effects` formula deltas (`perLevel * (L - N) + perBac * (b - bN)`).
 * - If `effectsByLevel` is empty, computes directly from `effects` via `atL1 + perLevel*(L-1) + perBac*(b-1)`.
 */
export function getBuildingLevelEffectRows(
  def: Pick<BaseLifeBuildingDef, 'effectsByLevel' | 'effects'>,
  level: number
): NationPolicyEffect[] {
  const L = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
  if (L <= 0) return [];

  const arr = Array.isArray(def.effectsByLevel) ? def.effectsByLevel : [];
  const formulas = Array.isArray(def.effects) ? def.effects : [];

  if (arr.length > 0 && L <= arr.length) {
    const eff = arr[L - 1];
    if (!eff || typeof eff !== 'object') return [];
    const rows: NationPolicyEffect[] = [];
    for (const [key, val] of Object.entries(eff)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        rows.push({ key, value: val });
      }
    }
    return rows;
  }

  if (arr.length > 0 && L > arr.length) {
    const N = arr.length;
    const bN = getBuildingBac(N);
    const bL = getBuildingBac(L);
    const merged: Record<string, number> = {};
    const lastEff = arr[N - 1];
    if (lastEff && typeof lastEff === 'object') {
      for (const [key, val] of Object.entries(lastEff)) {
        if (typeof val === 'number' && Number.isFinite(val)) {
          merged[key] = val;
        }
      }
    }
    for (const f of formulas) {
      if (!f || typeof f.key !== 'string' || !f.key.trim()) continue;
      const key = f.key.trim();
      const baseVal =
        typeof merged[key] === 'number' && Number.isFinite(merged[key])
          ? merged[key]
          : 0;
      const perLevel = Number.isFinite(f.perLevel) ? f.perLevel : 0;
      const perBac = Number.isFinite(f.perBac) ? f.perBac : 0;
      merged[key] = baseVal + perLevel * (L - N) + perBac * (bL - bN);
    }
    const rows: NationPolicyEffect[] = [];
    for (const [key, value] of Object.entries(merged)) {
      if (Number.isFinite(value)) {
        rows.push({ key, value });
      }
    }
    return rows;
  }

  const rows: NationPolicyEffect[] = [];
  for (const f of formulas) {
    if (!f || typeof f.key !== 'string' || !f.key.trim()) continue;
    const value = getBuildingEffectFormulaValue(f, L);
    if (Number.isFinite(value)) {
      rows.push({ key: f.key.trim(), value });
    }
  }
  return rows;
}

/**
 * Raw CR cost for building/upgrading to `level` (1-indexed), before `buildCostPct`.
 * - Uses `costByLevel[L-1]` when present.
 * - If `costByLevel` has N entries and `L > N`, continues by growth formula from `costByLevel[N-1]`.
 * - Otherwise uses `round(costL1 * (1 + costGrowthPct/100)^(L-1))`.
 */
export function getBuildingRawCostAtLevel(
  def: Pick<BaseLifeBuildingDef, 'costByLevel' | 'costL1' | 'costGrowthPct'>,
  level: number
): number {
  const L = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const arr = Array.isArray(def.costByLevel) ? def.costByLevel : [];
  if (L - 1 < arr.length) {
    const v = arr[L - 1];
    if (typeof v === 'number' && Number.isFinite(v)) {
      return Math.max(0, Math.round(v));
    }
  }

  const growthPct =
    typeof def.costGrowthPct === 'number' && Number.isFinite(def.costGrowthPct)
      ? Math.max(0, Math.min(100, def.costGrowthPct))
      : DEFAULT_BUILDING_COST_GROWTH_PCT;
  const factor = 1 + growthPct / 100;

  if (arr.length > 0) {
    const last = arr[arr.length - 1];
    const base =
      typeof last === 'number' && Number.isFinite(last) ? Math.max(0, last) : 0;
    const steps = Math.max(0, L - arr.length);
    return Math.max(0, Math.round(base * Math.pow(factor, steps)));
  }

  const costL1 =
    typeof def.costL1 === 'number' && Number.isFinite(def.costL1)
      ? Math.max(0, def.costL1)
      : 0;
  return Math.max(0, Math.round(costL1 * Math.pow(factor, L - 1)));
}

function sanitizeBuildingEffects(raw: unknown): BaseLifeBuildingEffects {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: BaseLifeBuildingEffects = {};
  for (const key of BUILDING_EFFECT_KEYS) {
    const v = src[key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = v;
    }
  }
  return out;
}

function sanitizeEffectFormulas(
  raw: unknown
): BuildingEffectFormula[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: BuildingEffectFormula[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const f = item as Partial<BuildingEffectFormula>;
    const key = typeof f.key === 'string' ? f.key.trim() : '';
    if (!key) continue;
    out.push({
      key,
      atL1:
        typeof f.atL1 === 'number' && Number.isFinite(f.atL1) ? f.atL1 : 0,
      perLevel:
        typeof f.perLevel === 'number' && Number.isFinite(f.perLevel)
          ? f.perLevel
          : 0,
      perBac:
        typeof f.perBac === 'number' && Number.isFinite(f.perBac)
          ? f.perBac
          : 0,
    });
  }
  return out;
}

function sanitizeNamesByBac(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: string[] = [];
  for (let i = 0; i < 5; i++) {
    const item = raw[i];
    out.push(typeof item === 'string' ? item.trim() : '');
  }
  return out.some((s) => s.length > 0) ? out : undefined;
}

function clampAmount(raw: unknown, fallback: number | undefined): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(BUILDING_MAX_AMOUNT, Math.round(raw)));
  }
  return fallback;
}

function clampPct(raw: unknown, fallback: number | undefined): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, Math.min(100, raw));
  }
  return fallback;
}

export function cloneBuildingDef(b: BaseLifeBuildingDef): BaseLifeBuildingDef {
  return {
    ...b,
    ...(Array.isArray(b.namesByBac) ? { namesByBac: [...b.namesByBac] } : {}),
    costByLevel: [...b.costByLevel],
    effectsByLevel: b.effectsByLevel.map((e) => ({ ...e })),
    ...(Array.isArray(b.effects)
      ? { effects: b.effects.map((f) => ({ ...f })) }
      : {}),
  };
}

export function cloneBaseBuildingCatalog(
  catalog: readonly BaseLifeBuildingDef[] = DEFAULT_BASE_BUILDINGS
): BaseLifeBuildingDef[] {
  return catalog.map(cloneBuildingDef);
}

export function clonePrebuiltByTier(
  prebuilt: BaseLifePrebuiltByTier = DEFAULT_PREBUILT_BY_TIER
): BaseLifePrebuiltByTier {
  const out: BaseLifePrebuiltByTier = {};
  for (const tierKey of ['1', '2', '3', '4', '5']) {
    const list = prebuilt[tierKey] ?? DEFAULT_PREBUILT_BY_TIER[tierKey] ?? [];
    out[tierKey] = [...list];
  }
  return out;
}

const V2_UPGRADED_OLD_IDS = new Set([
  'khu_dan_cu',
  'ben_tau',
  'kho_tiep_te',
  'doanh_trai',
]);

export interface SanitizeCatalogOptions {
  buildingsV2Applied?: boolean;
}

export function sanitizeBaseBuildingCatalog(
  raw: unknown,
  options?: SanitizeCatalogOptions
): BaseLifeBuildingDef[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return cloneBaseBuildingCatalog(DEFAULT_BASE_BUILDINGS);
  }
  const applyV2Once = options?.buildingsV2Applied !== true;
  const byDefaultId = new Map(DEFAULT_BASE_BUILDINGS.map((b) => [b.id, b]));
  const seen = new Set<string>();
  const cleaned: BaseLifeBuildingDef[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<BaseLifeBuildingDef>;
    const id = typeof r.id === 'string' ? r.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const fb = byDefaultId.get(id);

    const isLegacyDefaultMoRong =
      id === 'mo_rong' &&
      r.maxLevel === 3 &&
      r.notForCapital === true &&
      Array.isArray(r.effectsByLevel) &&
      r.effectsByLevel.some(
        (e) =>
          e &&
          typeof e === 'object' &&
          typeof (e as BaseLifeBuildingEffects).tierUp === 'number'
      );

    let maxLevel = isLegacyDefaultMoRong
      ? 15
      : typeof r.maxLevel === 'number' && Number.isFinite(r.maxLevel)
        ? Math.max(1, Math.round(r.maxLevel))
        : (fb?.maxLevel ?? DEFAULT_BUILDING_MAX_LEVEL);

    const minTier =
      typeof r.minTier === 'number' && Number.isFinite(r.minTier)
        ? Math.max(1, Math.min(5, Math.round(r.minTier)))
        : (fb?.minTier ?? 1);

    let nameVi =
      typeof r.nameVi === 'string' && r.nameVi.trim()
        ? r.nameVi.trim()
        : (fb?.nameVi ?? id);
    let nameEn =
      typeof r.nameEn === 'string' && r.nameEn.trim()
        ? r.nameEn.trim()
        : (fb?.nameEn ?? nameVi);

    let category: BuildingCategory | undefined =
      typeof r.category === 'string' &&
      VALID_BUILDING_CATEGORIES.has(r.category as BuildingCategory)
        ? (r.category as BuildingCategory)
        : fb?.category;

    let jobGroup: BuildingJobGroup | undefined =
      typeof r.jobGroup === 'string' &&
      VALID_BUILDING_JOB_GROUPS.has(r.jobGroup as BuildingJobGroup)
        ? (r.jobGroup as BuildingJobGroup)
        : fb?.jobGroup;

    let namesByBac =
      sanitizeNamesByBac(r.namesByBac) ??
      (fb?.namesByBac ? [...fb.namesByBac] : undefined);

    const capitalOnly =
      typeof r.capitalOnly === 'boolean'
        ? r.capitalOnly
        : (fb?.capitalOnly ?? false);
    const notForCapital = isLegacyDefaultMoRong
      ? false
      : typeof r.notForCapital === 'boolean'
        ? r.notForCapital
        : fb?.notForCapital;
    const staffPerLevel =
      typeof r.staffPerLevel === 'number' && Number.isFinite(r.staffPerLevel)
        ? Math.max(0, Math.round(r.staffPerLevel))
        : fb?.staffPerLevel;

    let costByLevel: number[];
    if (isLegacyDefaultMoRong && fb) {
      costByLevel = [...fb.costByLevel];
    } else if (Array.isArray(r.costByLevel)) {
      const limit = Math.min(maxLevel, r.costByLevel.length);
      costByLevel = [];
      for (let i = 0; i < limit; i++) {
        const rawCost = r.costByLevel[i];
        const fbCost =
          fb?.costByLevel[i] ??
          fb?.costByLevel[fb.costByLevel.length - 1] ??
          3000 * (i + 1);
        costByLevel.push(
          typeof rawCost === 'number' && Number.isFinite(rawCost)
            ? Math.max(0, Math.min(BUILDING_MAX_AMOUNT, Math.round(rawCost)))
            : fbCost
        );
      }
    } else if (r.costL1 !== undefined) {
      costByLevel = [];
    } else if (fb) {
      costByLevel = [...fb.costByLevel];
    } else {
      costByLevel = [];
    }

    let effectsByLevel: BaseLifeBuildingEffects[];
    if (isLegacyDefaultMoRong && fb) {
      effectsByLevel = fb.effectsByLevel.map((e) => ({ ...e }));
    } else if (Array.isArray(r.effectsByLevel)) {
      const limit = Math.min(maxLevel, r.effectsByLevel.length);
      effectsByLevel = [];
      for (let i = 0; i < limit; i++) {
        const rawEff = r.effectsByLevel[i];
        const fbEff = fb?.effectsByLevel[i] ?? {};
        effectsByLevel.push(
          rawEff && typeof rawEff === 'object'
            ? sanitizeBuildingEffects(rawEff)
            : { ...fbEff }
        );
      }
    } else if (Array.isArray(r.effects)) {
      effectsByLevel = [];
    } else if (fb) {
      effectsByLevel = fb.effectsByLevel.map((e) => ({ ...e }));
    } else {
      effectsByLevel = [];
    }

    let costL1 = clampAmount(r.costL1, fb?.costL1 ?? costByLevel[0]);
    const costGrowthPct = clampPct(r.costGrowthPct, fb?.costGrowthPct);
    const nmPerBac = clampAmount(r.nmPerBac, fb?.nmPerBac);
    const wpPerBac = clampAmount(r.wpPerBac, fb?.wpPerBac);
    const jobsPctPerLevel = clampPct(r.jobsPctPerLevel, fb?.jobsPctPerLevel);

    let effects =
      sanitizeEffectFormulas(r.effects) ??
      (fb?.effects ? fb.effects.map((f) => ({ ...f })) : undefined);

    // P2-1a ITEM 5: One-time migration for the 4 legacy rows (preserving L1-L3 arrays).
    if (applyV2Once && V2_UPGRADED_OLD_IDS.has(id) && fb) {
      maxLevel = 15;
      if (id === 'ben_tau') {
        nameVi = fb.nameVi;
        nameEn = fb.nameEn;
        category = fb.category;
        jobGroup = fb.jobGroup;
      } else if (id === 'kho_tiep_te') {
        category = fb.category;
        namesByBac = fb.namesByBac ? [...fb.namesByBac] : namesByBac;
      } else if (id === 'khu_dan_cu') {
        category = fb.category;
        namesByBac = fb.namesByBac ? [...fb.namesByBac] : namesByBac;
      } else if (id === 'doanh_trai') {
        category = fb.category;
        jobGroup = fb.jobGroup;
      }
      if (costL1 === undefined) {
        costL1 = costByLevel[0] ?? fb.costL1;
      }
      if (!effects || effects.length === 0) {
        effects = fb.effects ? fb.effects.map((f) => ({ ...f })) : undefined;
      }
    }

    const row: BaseLifeBuildingDef = {
      id,
      nameVi,
      nameEn,
      ...(category !== undefined ? { category } : {}),
      ...(jobGroup !== undefined ? { jobGroup } : {}),
      ...(namesByBac !== undefined ? { namesByBac } : {}),
      maxLevel,
      minTier,
      capitalOnly,
      ...(notForCapital !== undefined ? { notForCapital } : {}),
      ...(costL1 !== undefined ? { costL1 } : {}),
      ...(costGrowthPct !== undefined ? { costGrowthPct } : {}),
      ...(nmPerBac !== undefined ? { nmPerBac } : {}),
      ...(wpPerBac !== undefined ? { wpPerBac } : {}),
      ...(jobsPctPerLevel !== undefined ? { jobsPctPerLevel } : {}),
      costByLevel,
      ...(staffPerLevel !== undefined ? { staffPerLevel } : {}),
      effectsByLevel,
      ...(effects !== undefined ? { effects } : {}),
    };
    cleaned.push(row);
  }

  // Inject new default core buildings into standard legacy catalogs once.
  if (applyV2Once && cleaned.length > 0 && seen.has('khu_dan_cu')) {
    for (const coreId of ['cho', 'trung_tam_chi_huy']) {
      if (!seen.has(coreId)) {
        const coreDef = byDefaultId.get(coreId);
        if (coreDef) {
          seen.add(coreId);
          cleaned.push(cloneBuildingDef(coreDef));
        }
      }
    }
  }

  if (
    cleaned.length > 0 &&
    !seen.has('ben_gear_du_phong') &&
    seen.has('khu_dan_cu') &&
    seen.has('ben_tau')
  ) {
    const spareDef = byDefaultId.get('ben_gear_du_phong');
    if (spareDef) {
      cleaned.push(cloneBuildingDef(spareDef));
    }
  }

  if (
    cleaned.length > 0 &&
    !seen.has('cong_phu_khong_gian') &&
    seen.has('khu_dan_cu') &&
    seen.has('ben_tau')
  ) {
    const subGateDef = byDefaultId.get('cong_phu_khong_gian');
    if (subGateDef) {
      cleaned.push(cloneBuildingDef(subGateDef));
    }
  }

  return cleaned.length > 0
    ? cleaned
    : cloneBaseBuildingCatalog(DEFAULT_BASE_BUILDINGS);
}

export function sanitizePrebuiltByTier(
  raw: unknown,
  catalog: readonly BaseLifeBuildingDef[] = DEFAULT_BASE_BUILDINGS
): BaseLifePrebuiltByTier {
  const validIds = new Set(catalog.map((b) => b.id));
  const src =
    raw && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : undefined;
  const out: BaseLifePrebuiltByTier = {};
  for (const tierKey of ['1', '2', '3', '4', '5']) {
    const rawList = src ? src[tierKey] : undefined;
    if (Array.isArray(rawList)) {
      const seen = new Set<string>();
      const ids: string[] = [];
      for (const item of rawList) {
        if (typeof item !== 'string') continue;
        const id = item.trim();
        if (!id || !validIds.has(id) || seen.has(id)) continue;
        seen.add(id);
        ids.push(id);
      }
      out[tierKey] = ids;
    } else {
      out[tierKey] = (DEFAULT_PREBUILT_BY_TIER[tierKey] ?? []).filter((id) =>
        validIds.has(id)
      );
    }
  }
  return out;
}

export function getPrebuiltBuildingsForTier(
  tier: number,
  cfg?: Pick<BaseLifeConfig, 'buildings'> | null
): string[] {
  const clamped = Math.max(1, Math.min(5, Math.round(tier)));
  const map = cfg?.buildings?.prebuiltByTier ?? DEFAULT_PREBUILT_BY_TIER;
  return map[String(clamped)] ?? map['3'] ?? [];
}
