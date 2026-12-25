import type {
  BaseLifeConfig,
  BaseLifeTraitDef,
  BaseLifeTraitEffects,
} from '../types/game';

export const DEFAULT_BASE_TRAITS: readonly BaseLifeTraitDef[] = [
  {
    id: 'vanh_dai_tieu_hanh_tinh',
    nameVi: 'Vành đai tiểu hành tinh',
    nameEn: 'Asteroid Belt',
    positive: true,
    weight: 10,
    effects: { defPct: 10, pirateMult: 0.5 },
  },
  {
    id: 'phao_dai_co',
    nameVi: 'Pháo đài cổ',
    nameEn: 'Ancient Citadel',
    positive: true,
    weight: 10,
    effects: { garrisonCapPlus: 2 },
  },
  {
    id: 'hem_trong_luc',
    nameVi: 'Hẻm trọng lực',
    nameEn: 'Gravity Trench',
    positive: true,
    weight: 10,
    effects: { enemyShipPct: -10 },
  },
  {
    id: 'mat_khuat_hanh_tinh',
    nameVi: 'Mặt khuất hành tinh',
    nameEn: 'Dark Side Orbit',
    positive: true,
    weight: 10,
    effects: { hiddenFromIntel: true },
  },
  {
    id: 'nga_ba_thuong_mai',
    nameVi: 'Ngã ba thương mại',
    nameEn: 'Trade Crossroads',
    positive: true,
    weight: 10,
    effects: { incomePct: 15 },
  },
  {
    id: 'mo_quang_giau',
    nameVi: 'Mỏ quặng giàu',
    nameEn: 'Rich Ore Vein',
    positive: true,
    weight: 10,
    effects: { incomePct: 10, nmOutputPct: 50 },
  },
  {
    id: 'mo_khi',
    nameVi: 'Mỏ khí',
    nameEn: 'Gas Deposit',
    positive: true,
    weight: 10,
    effects: { supplyDecayPct: -20 },
  },
  {
    id: 'mo_tinh_the_hiem',
    nameVi: 'Mỏ tinh thể hiếm',
    nameEn: 'Rare Crystal Mine',
    positive: true,
    weight: 10,
    effects: { incomePct: 5 },
  },
  {
    id: 'vung_thuy_canh',
    nameVi: 'Vùng thuỷ canh',
    nameEn: 'Hydroponic Zone',
    positive: true,
    weight: 10,
    effects: { popGrowthPct: 30 },
  },
  {
    id: 'cang_sau',
    nameVi: 'Cảng sâu',
    nameEn: 'Deep Space Dock',
    positive: true,
    weight: 10,
    effects: { repairSpeedPct: 20 },
  },
  {
    id: 'khu_nghi_duong',
    nameVi: 'Khu nghỉ dưỡng',
    nameEn: 'Resort Sector',
    positive: true,
    weight: 10,
    effects: { attractionPct: 20, incomePct: 5 },
  },
  {
    id: 'tram_nghi',
    nameVi: 'Trạm nghỉ',
    nameEn: 'Waystation',
    positive: true,
    weight: 10,
    effects: { supplyDecayPct: -30 },
  },
  {
    id: 'nut_giao_thong',
    nameVi: 'Nút giao thông',
    nameEn: 'Transit Hub',
    positive: true,
    weight: 10,
    effects: { chiVienPct: 15 },
  },
  {
    id: 'hanh_lang_lo_thien',
    nameVi: 'Hành lang lộ thiên',
    nameEn: 'Exposed Corridor',
    positive: false,
    weight: 10,
    effects: { tensionRatePct: 25 },
  },
  {
    id: 'vung_bao_tu',
    nameVi: 'Vùng bão từ',
    nameEn: 'Magnetic Storm Zone',
    positive: false,
    weight: 10,
    effects: { shieldPctBoth: -10 },
  },
  {
    id: 'vung_heo_lanh',
    nameVi: 'Vùng hẻo lánh',
    nameEn: 'Remote Sector',
    positive: false,
    weight: 10,
    effects: { chiVienPct: -15 },
  },
  {
    id: 'gan_o_cuop_bien',
    nameVi: 'Gần ổ cướp biển',
    nameEn: 'Near Pirate Nest',
    positive: false,
    weight: 10,
    effects: { pirateMult: 2 },
  },
  {
    id: 'vung_buc_xa',
    nameVi: 'Vùng bức xạ',
    nameEn: 'Radiation Belt',
    positive: false,
    weight: 10,
    effects: { popGrowthPct: -30, defPct: 5 },
  },
  {
    id: 'tinh_van_day',
    nameVi: 'Tinh vân dày',
    nameEn: 'Dense Nebula',
    positive: false,
    weight: 10,
    effects: { hiddenFromIntel: true },
  },
  {
    id: 'thien_thach_troi',
    nameVi: 'Thiên thạch trôi',
    nameEn: 'Drifting Meteors',
    positive: false,
    weight: 10,
    effects: { siegeShieldRegenPct: -20 },
  },
];

const NUMERIC_TRAIT_EFFECT_KEYS: readonly (keyof Omit<
  BaseLifeTraitEffects,
  'hiddenFromIntel'
>)[] = [
  'defPct',
  'enemyShipPct',
  'pirateMult',
  'incomePct',
  'supplyDecayPct',
  'popGrowthPct',
  'attractionPct',
  'repairSpeedPct',
  'chiVienPct',
  'tensionRatePct',
  'shieldPctBoth',
  'siegeShieldRegenPct',
  'garrisonCapPlus',
  'nmOutputPct',
];

export function cloneBaseTraitEffects(
  effects: BaseLifeTraitEffects
): BaseLifeTraitEffects {
  return { ...effects };
}

export function cloneBaseTraitsTable(
  table: readonly BaseLifeTraitDef[] = DEFAULT_BASE_TRAITS
): BaseLifeTraitDef[] {
  return table.map((row) => ({
    ...row,
    effects: cloneBaseTraitEffects(row.effects),
  }));
}

function sanitizeTraitEffects(raw: unknown): BaseLifeTraitEffects {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out: BaseLifeTraitEffects = {};
  for (const key of NUMERIC_TRAIT_EFFECT_KEYS) {
    const v = src[key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      if (key === 'pirateMult') {
        out[key] = Math.max(0, v);
      } else {
        out[key] = v;
      }
    }
  }
  if (typeof src.hiddenFromIntel === 'boolean') {
    out.hiddenFromIntel = src.hiddenFromIntel;
  }
  return out;
}

export function sanitizeBaseTraitsTable(raw: unknown): BaseLifeTraitDef[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return cloneBaseTraitsTable(DEFAULT_BASE_TRAITS);
  }
  const byDefaultId = new Map(DEFAULT_BASE_TRAITS.map((t) => [t.id, t]));
  const seen = new Set<string>();
  const cleaned: BaseLifeTraitDef[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<BaseLifeTraitDef>;
    const id = typeof r.id === 'string' ? r.id.trim() : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const fallback = byDefaultId.get(id);
    const nameVi =
      typeof r.nameVi === 'string' && r.nameVi.trim()
        ? r.nameVi.trim()
        : fallback?.nameVi ?? id;
    const nameEn =
      typeof r.nameEn === 'string' && r.nameEn.trim()
        ? r.nameEn.trim()
        : fallback?.nameEn ?? nameVi;
    const positive =
      typeof r.positive === 'boolean'
        ? r.positive
        : fallback?.positive ?? true;
    const weight =
      typeof r.weight === 'number' && Number.isFinite(r.weight)
        ? Math.max(0, Math.round(r.weight))
        : fallback?.weight ?? 10;
    const effects =
      r.effects && typeof r.effects === 'object'
        ? sanitizeTraitEffects(r.effects)
        : cloneBaseTraitEffects(fallback?.effects ?? {});
    if (
      fallback?.effects.nmOutputPct !== undefined &&
      effects.nmOutputPct === undefined &&
      !(r.effects && typeof r.effects === 'object' && 'nmOutputPct' in r.effects)
    ) {
      effects.nmOutputPct = fallback.effects.nmOutputPct;
    }
    cleaned.push({ id, nameVi, nameEn, positive, weight, effects });
  }

  return cleaned.length > 0
    ? cleaned
    : cloneBaseTraitsTable(DEFAULT_BASE_TRAITS);
}

/**
 * Rolls 0 or 1..maxPerBase distinct trait IDs for a base by weight.
 * Capitals only receive positive traits.
 */
export function rollBaseTraits(
  rng: () => number,
  cfg: BaseLifeConfig,
  isCapital = false
): string[] {
  const maxPerBase = Math.max(0, Math.floor(cfg.traits?.maxPerBase ?? 0));
  if (maxPerBase <= 0) return [];

  const chanceNonePct = Math.max(
    0,
    Math.min(100, cfg.traits?.chanceNonePct ?? 0)
  );
  if (rng() * 100 < chanceNonePct) {
    return [];
  }

  const table =
    cfg.traits?.table && cfg.traits.table.length > 0
      ? cfg.traits.table
      : DEFAULT_BASE_TRAITS;
  const pool = table.filter((t) => t.weight > 0 && (!isCapital || t.positive));
  if (pool.length === 0) return [];

  const targetCount = Math.min(
    pool.length,
    1 + Math.floor(rng() * maxPerBase)
  );

  const remaining = [...pool];
  const picked: string[] = [];

  for (let i = 0; i < targetCount && remaining.length > 0; i++) {
    let totalWeight = 0;
    for (const item of remaining) {
      totalWeight += item.weight;
    }
    if (totalWeight <= 0) break;

    let roll = rng() * totalWeight;
    let chosenIdx = remaining.length - 1;
    for (let j = 0; j < remaining.length; j++) {
      roll -= remaining[j].weight;
      if (roll <= 0) {
        chosenIdx = j;
        break;
      }
    }
    picked.push(remaining[chosenIdx].id);
    remaining.splice(chosenIdx, 1);
  }

  return picked;
}
