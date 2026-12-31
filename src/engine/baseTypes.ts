import { getCachedConfig, setCachedConfig } from './configCache';
import type {
  BaseLifeState,
  BaseTokenShape,
  BaseType,
  BaseTypePassiveEffects,
  BaseTypeRow,
  BaseTypesConfig,
  BattleSize,
  CustomBaseTypeRow,
  Language,
  SectorDefinition,
} from '../types/game';

export type BaseTypesConfigInput = Partial<BaseTypesConfig> | null | undefined;

export const LEGACY_BASE_TYPES: readonly BaseType[] = [
  'outpost',
  'colony',
  'relay',
  'fortress',
  'shipyard',
  'capital',
] as const;

export const ALL_BASE_TYPES: readonly BaseType[] = [
  'outpost',
  'colony',
  'relay',
  'fortress',
  'shipyard',
  'capital',
  'logistics_hub',
  'transit_station',
  'mining_station',
  'research_station',
  'habitat_station',
  'hightech_station',
  'trade_station',
  'gate_station',
  'fire_platform',
  'medical_station',
] as const;

export const BASE_TYPE_TEMPLATE_OPTIONS: readonly BaseType[] = [
  'outpost',
  'colony',
  'relay',
  'fortress',
  'shipyard',
  'capital',
] as const;

const LEGACY_TEMPLATE_SET = new Set<string>(BASE_TYPE_TEMPLATE_OPTIONS);

export const DEFAULT_CAPITAL_MULT = 100;

export const DEFAULT_BASE_TYPE_TABLE: Record<BaseType, BaseTypeRow> = {
  outpost: {
    id: 'outpost',
    nameVi: 'Tiền đồn',
    nameEn: 'Outpost',
    descriptionVi: 'Tiền đồn biên giới giữ tuyến đầu và xây dựng nhanh gọn.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 1500,
    shieldL1: 1000,
    hpPerLevel: 60,
    shieldPerLevel: 150,
    hpPerMk: 300,
    shieldPerMk: 600,
    defenseSquad: 3,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 3,
    genWeightMid: 0,
    templateFrom: 'outpost',
    passiveVi: 'Xây/nâng công trình −20% chi phí.',
    passiveEffects: { buildCostPct: -20 },
  },
  relay: {
    id: 'relay',
    nameVi: 'Trạm tiếp sóng',
    nameEn: 'Relay Station',
    descriptionVi: 'Trạm liên lạc và trinh sát tầm xa cho khu vực lân cận.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 1200,
    shieldL1: 1500,
    hpPerLevel: 50,
    shieldPerLevel: 200,
    hpPerMk: 250,
    shieldPerMk: 800,
    defenseSquad: 3,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 2,
    genWeightMid: 0,
    templateFrom: 'relay',
    passiveVi:
      'Tình báo +1 căn cứ địch kề, Tuần phòng x1.5, báo đột kích sớm +1 ngày.',
    passiveEffects: {},
  },
  colony: {
    id: 'colony',
    nameVi: 'Thuộc địa',
    nameEn: 'Colony',
    descriptionVi: 'Khu khai hoang mở rộng dân số và nguồn thu địa phương.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 2000,
    shieldL1: 1200,
    hpPerLevel: 100,
    shieldPerLevel: 150,
    hpPerMk: 500,
    shieldPerMk: 600,
    defenseSquad: 4,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 2,
    genWeightMid: 0,
    templateFrom: 'colony',
    passiveVi: 'Tăng dân +20%, CR tháng +10%.',
    passiveEffects: { popGrowthPct: 20, incomePct: 10 },
  },
  shipyard: {
    id: 'shipyard',
    nameVi: 'Xưởng tàu',
    nameEn: 'Shipyard',
    descriptionVi: 'Xưởng đóng và bảo dưỡng chiến hạm quy mô lớn.',
    tokenShape: 'square',
    battleSize: 6,
    hpL1: 3000,
    shieldL1: 2000,
    hpPerLevel: 100,
    shieldPerLevel: 300,
    hpPerMk: 500,
    shieldPerMk: 1000,
    defenseSquad: 6,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 2,
    genWeightNear: 0,
    genWeightMid: 2,
    templateFrom: 'shipyard',
    passiveVi: 'Sửa tàu −30% giá, Bến tàu +50% hiệu quả.',
    passiveEffects: { repairFeePct: -30 },
  },
  fortress: {
    id: 'fortress',
    nameVi: 'Pháo đài',
    nameEn: 'Fortress',
    descriptionVi: 'Pháo đài bọc giáp dày án ngữ tuyến trọng yếu.',
    tokenShape: 'square',
    battleSize: 6,
    hpL1: 4000,
    shieldL1: 3000,
    hpPerLevel: 150,
    shieldPerLevel: 350,
    hpPerMk: 800,
    shieldPerMk: 1500,
    defenseSquad: 8,
    localPerMk: 3,
    patrolTypeMult: 2,
    spareSlotMult: 1,
    genWeightNear: 0,
    genWeightMid: 2,
    templateFrom: 'fortress',
    passiveVi: 'Cảnh giác + Công sự x1.25, nhận sát thương vây −10%.',
    passiveEffects: { siegeDamageTakenPct: -10 },
  },
  capital: {
    id: 'capital',
    nameVi: 'Thủ đô',
    nameEn: 'Capital',
    descriptionVi:
      'Trung tâm đầu não quốc gia với ô chính sách, Thủ hộ và hạm đội chủ lực.',
    tokenShape: 'square',
    battleSize: 8,
    hpL1: 4000,
    shieldL1: 3000,
    hpPerLevel: 150,
    shieldPerLevel: 350,
    hpPerMk: 800,
    shieldPerMk: 1500,
    defenseSquad: 30,
    localPerMk: 2,
    patrolTypeMult: 100,
    spareSlotMult: 10,
    genWeightNear: 0,
    genWeightMid: 0,
    templateFrom: 'capital',
    passiveVi: 'Ô chính sách quốc gia, Thủ hộ và hạm đội chủ lực.',
    passiveEffects: {},
  },
  logistics_hub: {
    id: 'logistics_hub',
    nameVi: 'Trung tâm logistics',
    nameEn: 'Logistics Hub',
    descriptionVi: 'Đầu mối tiếp vận điều phối hàng hóa và chi viện khu vực.',
    tokenShape: 'square',
    battleSize: 6,
    hpL1: 2500,
    shieldL1: 1500,
    hpPerLevel: 100,
    shieldPerLevel: 200,
    hpPerMk: 500,
    shieldPerMk: 800,
    defenseSquad: 4,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 2,
    genWeightNear: 0,
    genWeightMid: 1,
    templateFrom: 'shipyard',
    passiveVi: 'Tiếp tế x1.5, hao tiếp tế căn cứ kề −30%, chi viện +20%.',
    passiveEffects: { chiVienPct: 20 },
  },
  transit_station: {
    id: 'transit_station',
    nameVi: 'Trạm trung chuyển',
    nameEn: 'Transit Station',
    descriptionVi: 'Trạm điều vận giúp rút ngắn hành trình giữa các cứ điểm.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 1800,
    shieldL1: 1200,
    hpPerLevel: 80,
    shieldPerLevel: 180,
    hpPerMk: 400,
    shieldPerMk: 700,
    defenseSquad: 4,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 2,
    genWeightNear: 1,
    genWeightMid: 1,
    templateFrom: 'outpost',
    passiveVi: 'Hành quân −1 ngày/chặng, thêm −1 mỗi MK.',
    passiveEffects: {},
  },
  mining_station: {
    id: 'mining_station',
    nameVi: 'Trạm khai khoáng',
    nameEn: 'Mining Station',
    descriptionVi: 'Cơ sở khai thác khoáng sản tạo nguồn thu ổn định hằng tháng.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 2200,
    shieldL1: 800,
    hpPerLevel: 120,
    shieldPerLevel: 100,
    hpPerMk: 600,
    shieldPerMk: 400,
    defenseSquad: 3,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 1,
    genWeightMid: 0,
    templateFrom: 'colony',
    passiveVi: 'CR tháng +15%, sản lượng NM +50%.',
    passiveEffects: { incomePct: 15, nmOutputPct: 50 },
  },
  research_station: {
    id: 'research_station',
    nameVi: 'Trạm nghiên cứu',
    nameEn: 'Research Station',
    descriptionVi: 'Trung tâm nghiên cứu chiến thuật và nâng cao kinh nghiệm chiến đấu.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 1200,
    shieldL1: 1800,
    hpPerLevel: 50,
    shieldPerLevel: 250,
    hpPerMk: 250,
    shieldPerMk: 1000,
    defenseSquad: 3,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 1,
    genWeightMid: 0,
    templateFrom: 'colony',
    passiveVi: 'EXP trận tại căn cứ +15%.',
    passiveEffects: {},
  },
  habitat_station: {
    id: 'habitat_station',
    nameVi: 'Trạm dân cư',
    nameEn: 'Habitat Station',
    descriptionVi: 'Đô thị không gian tập trung dân cư lớn và đón người tị nạn.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 1500,
    shieldL1: 1000,
    hpPerLevel: 70,
    shieldPerLevel: 120,
    hpPerMk: 350,
    shieldPerMk: 500,
    defenseSquad: 4,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 1,
    genWeightMid: 0,
    templateFrom: 'colony',
    passiveVi: 'Trần dân +30%, hài lòng tăng, nhận tị nạn trước.',
    passiveEffects: { popCapPct: 30, refugeeIntakePct: 50 },
  },
  hightech_station: {
    id: 'hightech_station',
    nameVi: 'Trạm công nghệ cao',
    nameEn: 'High-Tech Station',
    descriptionVi: 'Trạm kỹ thuật cao tăng cường khiên năng lượng và trang bị đồn trú.',
    tokenShape: 'square',
    battleSize: 6,
    hpL1: 1500,
    shieldL1: 2500,
    hpPerLevel: 60,
    shieldPerLevel: 350,
    hpPerMk: 300,
    shieldPerMk: 1200,
    defenseSquad: 4,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 0,
    genWeightMid: 1,
    templateFrom: 'shipyard',
    passiveVi: 'Hồi shield vây +50%, GEAR đồn trú +2 cấp.',
    passiveEffects: { siegeShieldRegenPct: 50 },
  },
  trade_station: {
    id: 'trade_station',
    nameVi: 'Trạm thương mại',
    nameEn: 'Trade Station',
    descriptionVi: 'Đầu mối giao thương mở rộng nguồn thuế và ưu đãi giá chợ.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 1800,
    shieldL1: 1500,
    hpPerLevel: 80,
    shieldPerLevel: 200,
    hpPerMk: 400,
    shieldPerMk: 800,
    defenseSquad: 4,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 2,
    genWeightNear: 1,
    genWeightMid: 1,
    templateFrom: 'colony',
    passiveVi: 'Tăng thuế và ưu đãi giá chợ.',
    passiveEffects: {},
  },
  gate_station: {
    id: 'gate_station',
    nameVi: 'Cổng không gian',
    nameEn: 'Space Gate',
    descriptionVi: 'Cổng nhảy không gian kết nối trực tiếp các cổng và thủ đô.',
    tokenShape: 'square',
    battleSize: 6,
    hpL1: 2500,
    shieldL1: 3000,
    hpPerLevel: 100,
    shieldPerLevel: 350,
    hpPerMk: 500,
    shieldPerMk: 1500,
    defenseSquad: 6,
    localPerMk: 2,
    patrolTypeMult: 2,
    spareSlotMult: 1,
    genWeightNear: 0,
    genWeightMid: 0,
    templateFrom: 'fortress',
    passiveVi: 'Di chuyển cổng <-> cổng hoặc tới thủ đô luôn 1 ngày.',
    passiveEffects: {},
  },
  fire_platform: {
    id: 'fire_platform',
    nameVi: 'Trạm hỏa lực',
    nameEn: 'Fire Platform',
    descriptionVi: 'Nền tảng hỏa lực thuần quân sự hỗ trợ kỹ năng chiến đấu cực mạnh.',
    tokenShape: 'square',
    battleSize: 6,
    hpL1: 3000,
    shieldL1: 4000,
    hpPerLevel: 150,
    shieldPerLevel: 450,
    hpPerMk: 800,
    shieldPerMk: 2000,
    defenseSquad: 6,
    localPerMk: 3,
    patrolTypeMult: 2,
    spareSlotMult: 1,
    genWeightNear: 0,
    genWeightMid: 1,
    templateFrom: 'fortress',
    passiveVi: 'Không kinh tế, kỹ năng chiến đấu căn cứ x1.5.',
    passiveEffects: {},
  },
  medical_station: {
    id: 'medical_station',
    nameVi: 'Trạm quân y',
    nameEn: 'Medical Station',
    descriptionVi: 'Cơ sở quân y giúp sửa GEAR tiết kiệm và hồi phục phi công nhanh.',
    tokenShape: 'round',
    battleSize: 4,
    hpL1: 1500,
    shieldL1: 1500,
    hpPerLevel: 70,
    shieldPerLevel: 180,
    hpPerMk: 350,
    shieldPerMk: 700,
    defenseSquad: 3,
    localPerMk: 2,
    patrolTypeMult: 1,
    spareSlotMult: 1,
    genWeightNear: 1,
    genWeightMid: 0,
    templateFrom: 'outpost',
    passiveVi: 'Sửa GEAR rẻ hơn, phi công hồi nhanh hơn.',
    passiveEffects: {},
  },
};

export const DEFAULT_BASE_TYPES_CONFIG: BaseTypesConfig = {
  capitalMult: DEFAULT_CAPITAL_MULT,
  rows: DEFAULT_BASE_TYPE_TABLE,
};

const VALID_PASSIVE_EFFECT_KEYS: readonly (keyof BaseTypePassiveEffects)[] = [
  'popCapPct',
  'repairFeePct',
  'repairDays',
  'repairDaysMinus',
  'supplyDecayPct',
  'tierUp',
  'supportBarracks',
  'supportSlots',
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
  'buildCostPct',
  'siegeDamageTakenPct',
  'nmOutputPct',
  'refugeeIntakePct',
  'transportSpeedPct',
] as const;

const VALID_BASE_TYPE_SET = new Set<string>(ALL_BASE_TYPES);

function clampNum(raw: unknown, fallback: number, min: number, max = 999_999_999): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizePassiveEffects(
  raw: unknown,
  fallback: BaseTypePassiveEffects
): BaseTypePassiveEffects {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }
  const src = raw as Record<string, unknown>;
  const out: BaseTypePassiveEffects = {};
  for (const key of VALID_PASSIVE_EFFECT_KEYS) {
    const val = src[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out[key] = val;
    }
  }
  return out;
}

function sanitizeBuiltInRow(
  bt: BaseType,
  raw: unknown,
  def: BaseTypeRow
): BaseTypeRow {
  const r =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const tokenShape: BaseTokenShape =
    r.tokenShape === 'round' || r.tokenShape === 'square'
      ? r.tokenShape
      : def.tokenShape;
  const battleSize = clampNum(r.battleSize, def.battleSize, 1) as BattleSize;
  const templateFrom: BaseType =
    typeof r.templateFrom === 'string' && LEGACY_TEMPLATE_SET.has(r.templateFrom)
      ? (r.templateFrom as BaseType)
      : def.templateFrom;
  return {
    id: bt,
    nameVi:
      typeof r.nameVi === 'string' && r.nameVi.trim()
        ? r.nameVi.trim()
        : def.nameVi,
    nameEn:
      typeof r.nameEn === 'string' && r.nameEn.trim()
        ? r.nameEn.trim()
        : def.nameEn,
    descriptionVi:
      typeof r.descriptionVi === 'string' && r.descriptionVi.trim()
        ? r.descriptionVi.trim()
        : def.descriptionVi,
    ...(typeof r.descriptionEn === 'string' && r.descriptionEn.trim()
      ? { descriptionEn: r.descriptionEn.trim() }
      : {}),
    tokenShape,
    battleSize,
    hpL1: clampNum(r.hpL1, def.hpL1, 1),
    shieldL1: clampNum(r.shieldL1, def.shieldL1, 0),
    hpPerLevel: clampNum(r.hpPerLevel, def.hpPerLevel, 0),
    shieldPerLevel: clampNum(r.shieldPerLevel, def.shieldPerLevel, 0),
    hpPerMk: clampNum(r.hpPerMk, def.hpPerMk, 0),
    shieldPerMk: clampNum(r.shieldPerMk, def.shieldPerMk, 0),
    defenseSquad: clampNum(r.defenseSquad, def.defenseSquad, 1),
    localPerMk: clampNum(r.localPerMk, def.localPerMk, 0),
    patrolTypeMult: clampNum(r.patrolTypeMult, def.patrolTypeMult, 1),
    spareSlotMult: clampNum(r.spareSlotMult, def.spareSlotMult ?? 1, 0),
    genWeightNear: clampNum(r.genWeightNear, def.genWeightNear, 0),
    genWeightMid: clampNum(r.genWeightMid, def.genWeightMid, 0),
    templateFrom,
    passiveVi:
      typeof r.passiveVi === 'string' ? r.passiveVi : def.passiveVi,
    passiveEffects: (() => {
      if (r.passiveEffects === undefined) {
        return { ...def.passiveEffects };
      }
      const cleanedPe = sanitizePassiveEffects(r.passiveEffects, def.passiveEffects);
      if (
        def.passiveEffects.nmOutputPct !== undefined &&
        cleanedPe.nmOutputPct === undefined &&
        !(
          r.passiveEffects &&
          typeof r.passiveEffects === 'object' &&
          'nmOutputPct' in (r.passiveEffects as Record<string, unknown>)
        )
      ) {
        cleanedPe.nmOutputPct = def.passiveEffects.nmOutputPct;
      }
      if (
        def.passiveEffects.refugeeIntakePct !== undefined &&
        cleanedPe.refugeeIntakePct === undefined &&
        !(
          r.passiveEffects &&
          typeof r.passiveEffects === 'object' &&
          'refugeeIntakePct' in (r.passiveEffects as Record<string, unknown>)
        )
      ) {
        cleanedPe.refugeeIntakePct = def.passiveEffects.refugeeIntakePct;
      }
      return cleanedPe;
    })(),
  };
}

function sanitizeCustomRows(rawCustomRows: unknown): CustomBaseTypeRow[] {
  if (!Array.isArray(rawCustomRows) || rawCustomRows.length === 0) return [];
  const out: CustomBaseTypeRow[] = [];
  const seen = new Set<string>();
  for (const item of rawCustomRows) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const r = item as Record<string, unknown>;
    const rawId = typeof r.id === 'string' ? r.id.trim() : '';
    if (!rawId || VALID_BASE_TYPE_SET.has(rawId) || seen.has(rawId)) continue;
    seen.add(rawId);

    const roleOf: BaseType =
      typeof r.roleOf === 'string' &&
      VALID_BASE_TYPE_SET.has(r.roleOf) &&
      r.roleOf !== 'capital'
        ? (r.roleOf as BaseType)
        : 'outpost';
    const def = DEFAULT_BASE_TYPE_TABLE[roleOf];
    const base = sanitizeBuiltInRow(roleOf, r, def);
    out.push({
      ...base,
      id: rawId,
      roleOf,
    });
  }
  return out;
}

export function cloneBaseTypesConfig(
  cfg: BaseTypesConfig = DEFAULT_BASE_TYPES_CONFIG
): BaseTypesConfig {
  const rows = {} as Record<BaseType, BaseTypeRow>;
  for (const bt of ALL_BASE_TYPES) {
    const src = cfg.rows?.[bt] ?? DEFAULT_BASE_TYPE_TABLE[bt];
    rows[bt] = {
      ...src,
      passiveEffects: { ...(src.passiveEffects ?? {}) },
    };
  }
  const customRows =
    Array.isArray(cfg.customRows) && cfg.customRows.length > 0
      ? cfg.customRows.map((c) => ({
          ...c,
          passiveEffects: { ...(c.passiveEffects ?? {}) },
        }))
      : undefined;
  return {
    capitalMult: cfg.capitalMult,
    rows,
    ...(customRows ? { customRows } : {}),
  };
}

const baseTypesConfigCache = new WeakMap<object, BaseTypesConfig>();

export function sanitizeBaseTypesConfig(
  raw?: Partial<BaseTypesConfig> | unknown | null
): BaseTypesConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneBaseTypesConfig(DEFAULT_BASE_TYPES_CONFIG);
  }
  const cached = getCachedConfig(baseTypesConfigCache, raw);
  if (cached) return cached;
  const obj = raw as Record<string, unknown>;
  const capitalMult = clampNum(obj.capitalMult, DEFAULT_CAPITAL_MULT, 1);
  const rawRows =
    obj.rows && typeof obj.rows === 'object' && !Array.isArray(obj.rows)
      ? (obj.rows as Record<string, unknown>)
      : {};
  const rows = {} as Record<BaseType, BaseTypeRow>;
  for (const bt of ALL_BASE_TYPES) {
    rows[bt] = sanitizeBuiltInRow(bt, rawRows[bt], DEFAULT_BASE_TYPE_TABLE[bt]);
  }
  const customRows = sanitizeCustomRows(obj.customRows);
  return setCachedConfig(baseTypesConfigCache, raw, {
    capitalMult,
    rows,
    ...(customRows.length > 0 ? { customRows } : {}),
  });
}

export function getCustomBaseTypeRow(
  variantId: string | null | undefined,
  cfg?: Partial<BaseTypesConfig> | null
): CustomBaseTypeRow | undefined {
  if (!variantId || !cfg?.customRows || cfg.customRows.length === 0) {
    return undefined;
  }
  const cleanId = variantId.trim();
  if (!cleanId) return undefined;
  return cfg.customRows.find((r) => r.id === cleanId);
}

export function getBaseTypeRow(
  baseType: BaseType,
  cfg?: Partial<BaseTypesConfig> | null,
  variantId?: string | null
): BaseTypeRow | CustomBaseTypeRow {
  const safe = cfg ? sanitizeBaseTypesConfig(cfg) : DEFAULT_BASE_TYPES_CONFIG;
  if (variantId) {
    const custom = getCustomBaseTypeRow(variantId, safe);
    if (custom) return custom;
  }
  return safe.rows[baseType] ?? DEFAULT_BASE_TYPE_TABLE.outpost;
}

export function getSectorBaseTypeRow(
  sector: Pick<SectorDefinition, 'baseType' | 'baseTypeVariant'> | null | undefined,
  cfg?: Partial<BaseTypesConfig> | null
): BaseTypeRow | CustomBaseTypeRow {
  if (!sector) {
    return getBaseTypeRow('outpost', cfg);
  }
  return getBaseTypeRow(sector.baseType, cfg, sector.baseTypeVariant);
}

export function getBaseTypeDisplayName(
  baseType: BaseType,
  lang: Language = 'vi',
  cfg?: Partial<BaseTypesConfig> | null,
  variantId?: string | null
): string {
  const row = getBaseTypeRow(baseType, cfg, variantId);
  return lang === 'en' ? row.nameEn : row.nameVi;
}

export function allocateCustomBaseTypeId(
  cfg?: Partial<BaseTypesConfig> | null
): string {
  const used = new Set((cfg?.customRows ?? []).map((r) => r.id));
  let idx = 1;
  while (used.has(`custom_${idx}`)) {
    idx += 1;
  }
  return `custom_${idx}`;
}

/**
 * Sum of levels of all COMPLETED buildings (min 1), ignoring any `mkFloor`.
 * Used ONLY by capital defense skills #19/#20 so their strength stays unchanged on scaled capitals.
 */
export function getBuiltBaseLevel(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined
): number {
  const buildings = life?.buildings;
  if (!Array.isArray(buildings) || buildings.length === 0) return 1;
  let sum = 0;
  for (const b of buildings) {
    if (!b || typeof b.level !== 'number' || !Number.isFinite(b.level)) continue;
    if (b.level > 0) sum += Math.floor(b.level);
  }
  return Math.max(1, sum);
}

/**
 * Base level = max(sum of levels of all COMPLETED buildings, (life.mkFloor ?? 0) * 10), min 1.
 * A building currently under construction still counts its already-completed `level`.
 */
export function getBaseLevel(
  life:
    | (Pick<BaseLifeState, 'buildings'> & Partial<Pick<BaseLifeState, 'mkFloor'>>)
    | null
    | undefined
): number {
  const built = getBuiltBaseLevel(life);
  const rawFloor = life?.mkFloor;
  const floorLevel =
    typeof rawFloor === 'number' && Number.isFinite(rawFloor) && rawFloor > 0
      ? Math.floor(rawFloor) * 10
      : 0;
  return Math.max(built, floorLevel);
}

/**
 * Completed level of "Mở rộng căn cứ" (`mo_rong`).
 */
export function getExpansionBuildingLevel(
  life: Pick<BaseLifeState, 'buildings'> | null | undefined
): number {
  const buildings = life?.buildings;
  if (!Array.isArray(buildings)) return 0;
  let best = 0;
  for (const b of buildings) {
    if (b && b.id === 'mo_rong' && typeof b.level === 'number' && Number.isFinite(b.level)) {
      best = Math.max(best, Math.max(0, Math.floor(b.level)));
    }
  }
  return best;
}

/**
 * Base MK = max(computed MK from baseLevel & mo_rong, life.mkFloor ?? 0).
 */
export function getBaseMk(
  life:
    | (Pick<BaseLifeState, 'buildings'> & Partial<Pick<BaseLifeState, 'mkFloor'>>)
    | null
    | undefined,
  _baseType?: BaseType
): number {
  const level = getBaseLevel(life);
  const expLevel = getExpansionBuildingLevel(life);
  const byLevel = Math.floor(level / 10);
  const computed = Math.max(0, Math.min(byLevel, expLevel));
  const rawFloor = life?.mkFloor;
  const floor =
    typeof rawFloor === 'number' && Number.isFinite(rawFloor) && rawFloor > 0
      ? Math.floor(rawFloor)
      : 0;
  return Math.max(computed, floor);
}

const ROMAN_MK_LABELS: readonly string[] = [
  '0',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
];

export function formatMkLabel(mk: number): string {
  const k = Math.max(0, Math.floor(Number.isFinite(mk) ? mk : 0));
  if (k === 0) return 'MK-0';
  return `MK-${ROMAN_MK_LABELS[k] ?? String(k)}`;
}

/**
 * Display helper: "Xưởng tàu · MK-I · Level 12" (MK-0 shows "MK-0").
 */
export function formatBaseSize(
  type: BaseType,
  level: number,
  mk: number,
  lang: Language = 'vi',
  cfg?: Partial<BaseTypesConfig> | null,
  variantId?: string | null
): string {
  const row = getBaseTypeRow(type, cfg, variantId);
  const name = lang === 'en' ? row.nameEn : row.nameVi;
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return `${name} · ${formatMkLabel(mk)} · Level ${safeLevel}`;
}
