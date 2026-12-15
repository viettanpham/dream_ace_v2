import type {
  BaseLifeBuildingDef,
  BaseLifeBuildingEffects,
  BaseLifeConfig,
  BaseLifePrebuiltByTier,
} from '../types/game';

export const DEFAULT_BASE_BUILDINGS: readonly BaseLifeBuildingDef[] = [
  {
    id: 'khu_dan_cu',
    nameVi: 'Khu dân cư',
    nameEn: 'Residential District',
    maxLevel: 3,
    minTier: 1,
    capitalOnly: false,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { popCapPct: 20 },
      { popCapPct: 40 },
      { popCapPct: 60 },
    ],
  },
  {
    id: 'ben_tau',
    nameVi: 'Bến tàu',
    nameEn: 'Shipyard Berth',
    maxLevel: 3,
    minTier: 1,
    capitalOnly: false,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { repairFeePct: -20, repairDays: -1 },
      { repairFeePct: -40, repairDays: -2 },
      { repairFeePct: -60, repairDays: -3 },
    ],
  },
  {
    id: 'kho_tiep_te',
    nameVi: 'Kho tiếp tế',
    nameEn: 'Supply Depot',
    maxLevel: 3,
    minTier: 1,
    capitalOnly: false,
    costByLevel: [3000, 6000, 12000],
    effectsByLevel: [
      { supplyDecayPct: -20 },
      { supplyDecayPct: -40 },
      { supplyDecayPct: -60 },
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
    maxLevel: 5,
    minTier: 1,
    capitalOnly: false,
    costByLevel: [2500, 5000, 7500, 10000, 12500],
    effectsByLevel: [
      { supportBarracks: 1 },
      { supportBarracks: 2 },
      { supportBarracks: 3 },
      { supportBarracks: 4 },
      { supportBarracks: 5 },
    ],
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
  'subGate',
];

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

export function cloneBaseBuildingCatalog(
  catalog: readonly BaseLifeBuildingDef[] = DEFAULT_BASE_BUILDINGS
): BaseLifeBuildingDef[] {
  return catalog.map((b) => ({
    ...b,
    costByLevel: [...b.costByLevel],
    effectsByLevel: b.effectsByLevel.map((e) => ({ ...e })),
  }));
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

export function sanitizeBaseBuildingCatalog(raw: unknown): BaseLifeBuildingDef[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return cloneBaseBuildingCatalog(DEFAULT_BASE_BUILDINGS);
  }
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

    const maxLevel = isLegacyDefaultMoRong
      ? 15
      : typeof r.maxLevel === 'number' && Number.isFinite(r.maxLevel)
        ? Math.max(1, Math.round(r.maxLevel))
        : fb?.maxLevel ?? 3;
    const minTier =
      typeof r.minTier === 'number' && Number.isFinite(r.minTier)
        ? Math.max(1, Math.min(5, Math.round(r.minTier)))
        : fb?.minTier ?? 1;
    const nameVi =
      typeof r.nameVi === 'string' && r.nameVi.trim()
        ? r.nameVi.trim()
        : fb?.nameVi ?? id;
    const nameEn =
      typeof r.nameEn === 'string' && r.nameEn.trim()
        ? r.nameEn.trim()
        : fb?.nameEn ?? nameVi;
    const capitalOnly =
      typeof r.capitalOnly === 'boolean'
        ? r.capitalOnly
        : fb?.capitalOnly ?? false;
    const notForCapital = isLegacyDefaultMoRong
      ? false
      : typeof r.notForCapital === 'boolean'
        ? r.notForCapital
        : fb?.notForCapital;
    const staffPerLevel =
      typeof r.staffPerLevel === 'number' && Number.isFinite(r.staffPerLevel)
        ? Math.max(0, Math.round(r.staffPerLevel))
        : fb?.staffPerLevel;

    const costByLevel: number[] = [];
    for (let i = 0; i < maxLevel; i++) {
      const rawCost = Array.isArray(r.costByLevel) ? r.costByLevel[i] : undefined;
      const fbCost = fb?.costByLevel[i] ?? fb?.costByLevel[fb.costByLevel.length - 1] ?? 3000 * (i + 1);
      const cost =
        typeof rawCost === 'number' && Number.isFinite(rawCost)
          ? Math.max(0, Math.round(rawCost))
          : fbCost;
      costByLevel.push(cost);
    }

    const effectsByLevel: BaseLifeBuildingEffects[] = [];
    for (let i = 0; i < maxLevel; i++) {
      const rawEff =
        !isLegacyDefaultMoRong && Array.isArray(r.effectsByLevel)
          ? r.effectsByLevel[i]
          : undefined;
      const fbEff = fb?.effectsByLevel[i] ?? {};
      effectsByLevel.push(
        rawEff && typeof rawEff === 'object'
          ? sanitizeBuildingEffects(rawEff)
          : { ...fbEff }
      );
    }

    const row: BaseLifeBuildingDef = {
      id,
      nameVi,
      nameEn,
      maxLevel,
      minTier,
      capitalOnly,
      ...(notForCapital !== undefined ? { notForCapital } : {}),
      costByLevel,
      ...(staffPerLevel !== undefined ? { staffPerLevel } : {}),
      effectsByLevel,
    };
    cleaned.push(row);
  }

  if (
    cleaned.length > 0 &&
    !seen.has('ben_gear_du_phong') &&
    seen.has('khu_dan_cu') &&
    seen.has('ben_tau')
  ) {
    const spareDef = byDefaultId.get('ben_gear_du_phong');
    if (spareDef) {
      cleaned.push({
        ...spareDef,
        costByLevel: [...spareDef.costByLevel],
        effectsByLevel: spareDef.effectsByLevel.map((e) => ({ ...e })),
      });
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
      cleaned.push({
        ...subGateDef,
        costByLevel: [...subGateDef.costByLevel],
        effectsByLevel: subGateDef.effectsByLevel.map((e) => ({ ...e })),
      });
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
