import type {
  MysteryBoxContentId,
  MysteryBoxGradeConfig,
  MysteryBoxGradeId,
  MysteryBoxOverflowMode,
  MysteryBoxRow,
  MysteryBoxRowOverrides,
  MysteryBoxWpShopConfig,
  MysteryBoxesConfig,
} from '../types/game';

export const MYSTERY_BOX_MAX_NUMBER = 999_999_999;

export const MYSTERY_BOX_GRADE_IDS: readonly MysteryBoxGradeId[] = [
  'thuong',
  'hiem',
  'huyen_thoai',
  'than_thoai',
];

export const MYSTERY_BOX_CONTENT_IDS: readonly MysteryBoxContentId[] = [
  'vat_tu',
  'module',
  'the',
  'the_chien_cong',
  'the_exp',
  'the_credit',
  'the_buff',
  'nano',
];

export const MYSTERY_BOX_GRADE_LABELS: Record<
  MysteryBoxGradeId,
  { vi: string; en: string }
> = {
  thuong: { vi: 'Thường', en: 'Common' },
  hiem: { vi: 'Hiếm', en: 'Rare' },
  huyen_thoai: { vi: 'Huyền thoại', en: 'Legendary' },
  than_thoai: { vi: 'Thần thoại', en: 'Mythic' },
};

export const MYSTERY_BOX_CONTENT_LABELS: Record<
  MysteryBoxContentId,
  { vi: string; en: string }
> = {
  vat_tu: { vi: 'vật tư', en: 'Supply' },
  module: { vi: 'module', en: 'Module' },
  the: { vi: 'thẻ đa năng', en: 'Multi-Card' },
  the_chien_cong: { vi: 'thẻ chiến công', en: 'Merit Card' },
  the_exp: { vi: 'thẻ EXP', en: 'EXP Card' },
  the_credit: { vi: 'thẻ Credit', en: 'Credit Card' },
  the_buff: { vi: 'thẻ buff', en: 'Buff Card' },
  nano: { vi: 'vật liệu nano', en: 'Nano Material' },
};

export const DEFAULT_MYSTERY_BOX_FAMILY_WEIGHTS: Record<
  MysteryBoxContentId,
  Record<string, number>
> = {
  vat_tu: { hp_kit: 1, shield_kit: 1, sp_kit: 1, buff: 1, utility: 1 },
  module: { module: 1 },
  the: { exp: 20, credit: 20, wp: 20, buff: 40 },
  the_chien_cong: { wp: 1 },
  the_exp: { exp: 1 },
  the_credit: { credit: 1 },
  the_buff: { buff: 1 },
  nano: { nano: 1 },
};

export const DEFAULT_MYSTERY_BOX_GRADES: Record<
  MysteryBoxGradeId,
  MysteryBoxGradeConfig
> = {
  thuong: {
    jackpotPct: 5,
    normalTierWeights: { 1: 70, 2: 30 },
    jackpotTierWeights: { 3: 100 },
    amountMin: 1,
    amountMax: 5,
  },
  hiem: {
    jackpotPct: 5,
    normalTierWeights: { 1: 50, 2: 35, 3: 15 },
    jackpotTierWeights: { 4: 100 },
    amountMin: 3,
    amountMax: 10,
  },
  huyen_thoai: {
    jackpotPct: 8,
    normalTierWeights: { 1: 50, 2: 30, 3: 20 },
    jackpotTierWeights: { 4: 100 },
    amountMin: 5,
    amountMax: 30,
  },
  than_thoai: {
    jackpotPct: 10,
    normalTierWeights: { 1: 50, 2: 30, 3: 20 },
    jackpotTierWeights: { 4: 70, 5: 30 },
    amountMin: 10,
    amountMax: 100,
  },
};

export function makeDefaultMysteryBoxId(
  content: MysteryBoxContentId,
  grade: MysteryBoxGradeId
): string {
  return `hom_${content}_bi_an_${grade}`;
}

export const DEFAULT_MYSTERY_BOX_ROWS: MysteryBoxRow[] = [
  // Thường
  {
    id: 'hom_vat_tu_bi_an_thuong',
    grade: 'thuong',
    content: 'vat_tu',
    enabled: true,
    wpShop: { sell: true, priceWp: 15, ratePct: 30, stockMin: 1, stockMax: 5 },
  },
  {
    id: 'hom_the_bi_an_thuong',
    grade: 'thuong',
    content: 'the',
    enabled: true,
    wpShop: { sell: true, priceWp: 1000, ratePct: 30, stockMin: 1, stockMax: 5 },
  },
  {
    id: 'hom_the_chien_cong_bi_an_thuong',
    grade: 'thuong',
    content: 'the_chien_cong',
    enabled: true,
    wpShop: { sell: true, priceWp: 1200, ratePct: 30, stockMin: 1, stockMax: 5 },
  },
  // Hiếm
  {
    id: 'hom_vat_tu_bi_an_hiem',
    grade: 'hiem',
    content: 'vat_tu',
    enabled: true,
    wpShop: { sell: true, priceWp: 30, ratePct: 10, stockMin: 1, stockMax: 2 },
  },
  {
    id: 'hom_module_bi_an_hiem',
    grade: 'hiem',
    content: 'module',
    enabled: true,
    wpShop: { sell: true, priceWp: 50, ratePct: 10, stockMin: 1, stockMax: 2 },
  },
  {
    id: 'hom_the_bi_an_hiem',
    grade: 'hiem',
    content: 'the',
    enabled: true,
    wpShop: { sell: true, priceWp: 3500, ratePct: 10, stockMin: 1, stockMax: 2 },
  },
  {
    id: 'hom_the_chien_cong_bi_an_hiem',
    grade: 'hiem',
    content: 'the_chien_cong',
    enabled: true,
    wpShop: { sell: true, priceWp: 4000, ratePct: 10, stockMin: 1, stockMax: 2 },
  },
  // Huyền thoại
  {
    id: 'hom_vat_tu_bi_an_huyen_thoai',
    grade: 'huyen_thoai',
    content: 'vat_tu',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_module_bi_an_huyen_thoai',
    grade: 'huyen_thoai',
    content: 'module',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_the_bi_an_huyen_thoai',
    grade: 'huyen_thoai',
    content: 'the',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_the_chien_cong_bi_an_huyen_thoai',
    grade: 'huyen_thoai',
    content: 'the_chien_cong',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  // Thần thoại (4 Thủ hộ ids)
  {
    id: 'hom_vat_tu_bi_an_than_thoai',
    grade: 'than_thoai',
    content: 'vat_tu',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_module_bi_an_than_thoai',
    grade: 'than_thoai',
    content: 'module',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_the_bi_an_than_thoai',
    grade: 'than_thoai',
    content: 'the',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_the_chien_cong_bi_an_than_thoai',
    grade: 'than_thoai',
    content: 'the_chien_cong',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_nano_bi_an_thuong',
    grade: 'thuong',
    content: 'nano',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_nano_bi_an_hiem',
    grade: 'hiem',
    content: 'nano',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_nano_bi_an_huyen_thoai',
    grade: 'huyen_thoai',
    content: 'nano',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
  {
    id: 'hom_nano_bi_an_than_thoai',
    grade: 'than_thoai',
    content: 'nano',
    enabled: true,
    wpShop: { sell: false, priceWp: 0, ratePct: 0, stockMin: 1, stockMax: 1 },
  },
];

export const DEFAULT_NANO_BOX_TIER_RANGES: Record<
  number,
  { min: number; max: number }
> = {
  1: { min: 500, max: 2000 },
  2: { min: 2000, max: 5000 },
  3: { min: 5000, max: 15000 },
  4: { min: 15000, max: 40000 },
  5: { min: 40000, max: 100000 },
};

export const DEFAULT_MYSTERY_BOXES_CONFIG: MysteryBoxesConfig = {
  enabled: true,
  overflow: 'sell',
  grades: DEFAULT_MYSTERY_BOX_GRADES,
  rows: DEFAULT_MYSTERY_BOX_ROWS,
  nanoTierRanges: {
    1: { ...DEFAULT_NANO_BOX_TIER_RANGES[1] },
    2: { ...DEFAULT_NANO_BOX_TIER_RANGES[2] },
    3: { ...DEFAULT_NANO_BOX_TIER_RANGES[3] },
    4: { ...DEFAULT_NANO_BOX_TIER_RANGES[4] },
    5: { ...DEFAULT_NANO_BOX_TIER_RANGES[5] },
  },
};

export function isMysteryBoxGradeId(v: unknown): v is MysteryBoxGradeId {
  return (
    typeof v === 'string' &&
    (MYSTERY_BOX_GRADE_IDS as readonly string[]).includes(v)
  );
}

export function isMysteryBoxContentId(v: unknown): v is MysteryBoxContentId {
  return (
    typeof v === 'string' &&
    (MYSTERY_BOX_CONTENT_IDS as readonly string[]).includes(v)
  );
}

function clampPct(v: unknown, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, n));
}

function clampAmount(v: unknown, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(MYSTERY_BOX_MAX_NUMBER, Math.round(n)));
}

function clampWeight(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(MYSTERY_BOX_MAX_NUMBER, n);
}

function cloneTierWeights(
  w: Record<number, number>
): Record<number, number> {
  const out: Record<number, number> = {};
  for (const [k, v] of Object.entries(w)) {
    const tier = Math.round(Number(k));
    if (tier >= 1 && tier <= 5) {
      out[tier] = clampWeight(v);
    }
  }
  return out;
}

function sanitizeTierWeights(
  raw: unknown,
  fallback: Record<number, number>
): Record<number, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return cloneTierWeights(fallback);
  }
  const out: Record<number, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const tier = Math.round(Number(k));
    if (tier >= 1 && tier <= 5) {
      out[tier] = clampWeight(v);
    }
  }
  return Object.keys(out).length > 0 ? out : cloneTierWeights(fallback);
}

function sanitizeFamilyWeights(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = String(k).trim();
    if (!key) continue;
    out[key] = clampWeight(v);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function cloneGradeConfig(g: MysteryBoxGradeConfig): MysteryBoxGradeConfig {
  return {
    jackpotPct: g.jackpotPct,
    normalTierWeights: cloneTierWeights(g.normalTierWeights),
    jackpotTierWeights: cloneTierWeights(g.jackpotTierWeights),
    amountMin: g.amountMin,
    amountMax: g.amountMax,
  };
}

function cloneWpShop(w: MysteryBoxWpShopConfig): MysteryBoxWpShopConfig {
  return {
    sell: w.sell,
    priceWp: w.priceWp,
    ratePct: w.ratePct,
    stockMin: w.stockMin,
    stockMax: w.stockMax,
  };
}

function cloneOverrides(
  o?: MysteryBoxRowOverrides
): MysteryBoxRowOverrides | undefined {
  if (!o) return undefined;
  const out: MysteryBoxRowOverrides = {};
  if (o.jackpotPct !== undefined) out.jackpotPct = o.jackpotPct;
  if (o.normalTierWeights !== undefined) {
    out.normalTierWeights = cloneTierWeights(o.normalTierWeights);
  }
  if (o.jackpotTierWeights !== undefined) {
    out.jackpotTierWeights = cloneTierWeights(o.jackpotTierWeights);
  }
  if (o.amountMin !== undefined) out.amountMin = o.amountMin;
  if (o.amountMax !== undefined) out.amountMax = o.amountMax;
  if (o.familyWeights !== undefined) {
    out.familyWeights = { ...o.familyWeights };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function cloneRow(r: MysteryBoxRow): MysteryBoxRow {
  const overrides = cloneOverrides(r.overrides);
  return {
    id: r.id,
    grade: r.grade,
    content: r.content,
    enabled: r.enabled,
    ...(overrides ? { overrides } : {}),
    wpShop: cloneWpShop(r.wpShop),
  };
}

export function cloneMysteryBoxesConfig(
  cfg: MysteryBoxesConfig = DEFAULT_MYSTERY_BOXES_CONFIG
): MysteryBoxesConfig {
  const grades = {} as Record<MysteryBoxGradeId, MysteryBoxGradeConfig>;
  for (const g of MYSTERY_BOX_GRADE_IDS) {
    grades[g] = cloneGradeConfig(
      cfg.grades?.[g] ?? DEFAULT_MYSTERY_BOX_GRADES[g]
    );
  }
  const nanoTierRanges: Record<number, { min: number; max: number }> = {};
  for (const tier of [1, 2, 3, 4, 5]) {
    const srcRange =
      cfg.nanoTierRanges?.[tier] ?? DEFAULT_NANO_BOX_TIER_RANGES[tier];
    nanoTierRanges[tier] = { min: srcRange.min, max: srcRange.max };
  }
  return {
    enabled: cfg.enabled,
    overflow: cfg.overflow === 'lost' ? 'lost' : 'sell',
    grades,
    rows: (cfg.rows ?? DEFAULT_MYSTERY_BOX_ROWS).map(cloneRow),
    nanoTierRanges,
  };
}

function sanitizeGradeConfig(
  raw: unknown,
  fallback: MysteryBoxGradeConfig
): MysteryBoxGradeConfig {
  if (!raw || typeof raw !== 'object') return cloneGradeConfig(fallback);
  const src = raw as Partial<MysteryBoxGradeConfig>;
  const amountMin = clampAmount(src.amountMin, fallback.amountMin);
  const amountMax = Math.max(
    amountMin,
    clampAmount(src.amountMax, fallback.amountMax)
  );
  return {
    jackpotPct: clampPct(src.jackpotPct, fallback.jackpotPct),
    normalTierWeights: sanitizeTierWeights(
      src.normalTierWeights,
      fallback.normalTierWeights
    ),
    jackpotTierWeights: sanitizeTierWeights(
      src.jackpotTierWeights,
      fallback.jackpotTierWeights
    ),
    amountMin,
    amountMax,
  };
}

function sanitizeWpShop(
  raw: unknown,
  fallback: MysteryBoxWpShopConfig
): MysteryBoxWpShopConfig {
  if (!raw || typeof raw !== 'object') return cloneWpShop(fallback);
  const src = raw as Partial<MysteryBoxWpShopConfig>;
  const stockMin = clampAmount(src.stockMin, fallback.stockMin);
  const stockMax = Math.max(
    stockMin,
    clampAmount(src.stockMax, fallback.stockMax)
  );
  return {
    sell: typeof src.sell === 'boolean' ? src.sell : fallback.sell,
    priceWp: clampAmount(src.priceWp, fallback.priceWp),
    ratePct: clampPct(src.ratePct, fallback.ratePct),
    stockMin,
    stockMax,
  };
}

function sanitizeRowOverrides(
  raw: unknown
): MysteryBoxRowOverrides | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Partial<MysteryBoxRowOverrides>;
  const out: MysteryBoxRowOverrides = {};
  if (src.jackpotPct !== undefined && Number.isFinite(Number(src.jackpotPct))) {
    out.jackpotPct = clampPct(src.jackpotPct, 0);
  }
  if (src.normalTierWeights !== undefined) {
    const w = sanitizeTierWeights(src.normalTierWeights, {});
    if (Object.keys(w).length > 0) out.normalTierWeights = w;
  }
  if (src.jackpotTierWeights !== undefined) {
    const w = sanitizeTierWeights(src.jackpotTierWeights, {});
    if (Object.keys(w).length > 0) out.jackpotTierWeights = w;
  }
  if (src.amountMin !== undefined && Number.isFinite(Number(src.amountMin))) {
    out.amountMin = clampAmount(src.amountMin, 0);
  }
  if (src.amountMax !== undefined && Number.isFinite(Number(src.amountMax))) {
    out.amountMax = clampAmount(src.amountMax, 0);
  }
  if (
    out.amountMin !== undefined &&
    out.amountMax !== undefined &&
    out.amountMax < out.amountMin
  ) {
    out.amountMax = out.amountMin;
  }
  if (src.familyWeights !== undefined) {
    const fw = sanitizeFamilyWeights(src.familyWeights);
    if (fw) out.familyWeights = fw;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeMysteryBoxesConfig(
  raw: unknown
): MysteryBoxesConfig {
  const def = DEFAULT_MYSTERY_BOXES_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return cloneMysteryBoxesConfig(def);
  }
  const src = raw as Partial<MysteryBoxesConfig>;
  const overflow: MysteryBoxOverflowMode =
    src.overflow === 'lost' ? 'lost' : 'sell';

  const grades = {} as Record<MysteryBoxGradeId, MysteryBoxGradeConfig>;
  const rawGrades =
    src.grades && typeof src.grades === 'object' ? src.grades : undefined;
  for (const g of MYSTERY_BOX_GRADE_IDS) {
    grades[g] = sanitizeGradeConfig(
      rawGrades?.[g],
      DEFAULT_MYSTERY_BOX_GRADES[g]
    );
  }

  let rows: MysteryBoxRow[];
  if (Array.isArray(src.rows)) {
    const seen = new Set<string>();
    const defaultById = new Map(DEFAULT_MYSTERY_BOX_ROWS.map((r) => [r.id, r]));
    rows = [];
    for (const item of src.rows) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Partial<MysteryBoxRow>;
      const id = typeof r.id === 'string' ? r.id.trim() : '';
      if (!id || seen.has(id)) continue;
      if (!isMysteryBoxGradeId(r.grade)) continue;
      if (!isMysteryBoxContentId(r.content)) continue;
      seen.add(id);
      const fallbackRow = defaultById.get(id);
      const fallbackWp: MysteryBoxWpShopConfig = fallbackRow?.wpShop ?? {
        sell: false,
        priceWp: 0,
        ratePct: 0,
        stockMin: 1,
        stockMax: 1,
      };
      const overrides = sanitizeRowOverrides(r.overrides);
      rows.push({
        id,
        grade: r.grade,
        content: r.content,
        enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
        ...(overrides ? { overrides } : {}),
        wpShop: sanitizeWpShop(r.wpShop, fallbackWp),
      });
    }
  } else {
    rows = DEFAULT_MYSTERY_BOX_ROWS.map(cloneRow);
  }

  const nanoTierRanges: Record<number, { min: number; max: number }> = {};
  for (const tier of [1, 2, 3, 4, 5]) {
    const fb = DEFAULT_NANO_BOX_TIER_RANGES[tier];
    const rawR = src.nanoTierRanges?.[tier];
    const min = clampAmount(rawR?.min, fb.min);
    const max = Math.max(min, clampAmount(rawR?.max, fb.max));
    nanoTierRanges[tier] = { min, max };
  }

  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
    overflow,
    grades,
    rows,
    nanoTierRanges,
  };
}

export interface EffectiveMysteryBoxStats {
  jackpotPct: number;
  normalTierWeights: Record<number, number>;
  jackpotTierWeights: Record<number, number>;
  amountMin: number;
  amountMax: number;
  familyWeights: Record<string, number>;
}

function capModuleTierWeights(
  weights: Record<number, number>
): Record<number, number> {
  const out: Record<number, number> = {};
  for (const [k, v] of Object.entries(weights)) {
    const w = clampWeight(v);
    if (w <= 0) continue;
    const tier = Math.min(4, Math.max(1, Math.round(Number(k))));
    out[tier] = (out[tier] ?? 0) + w;
  }
  return out;
}

export function getEffectiveMysteryBoxStats(
  row: MysteryBoxRow,
  cfg: MysteryBoxesConfig = DEFAULT_MYSTERY_BOXES_CONFIG
): EffectiveMysteryBoxStats {
  const gradeCfg =
    cfg.grades?.[row.grade] ?? DEFAULT_MYSTERY_BOX_GRADES[row.grade];
  const ov = row.overrides;

  const jackpotPct = clampPct(
    ov?.jackpotPct ?? gradeCfg.jackpotPct,
    gradeCfg.jackpotPct
  );
  let normalTierWeights = cloneTierWeights(
    ov?.normalTierWeights ?? gradeCfg.normalTierWeights
  );
  let jackpotTierWeights = cloneTierWeights(
    ov?.jackpotTierWeights ?? gradeCfg.jackpotTierWeights
  );

  let amountMin = clampAmount(
    ov?.amountMin ?? gradeCfg.amountMin,
    gradeCfg.amountMin
  );
  let amountMax = Math.max(
    amountMin,
    clampAmount(ov?.amountMax ?? gradeCfg.amountMax, gradeCfg.amountMax)
  );

  if (row.content === 'module') {
    amountMin = 1;
    amountMax = 1;
    normalTierWeights = capModuleTierWeights(normalTierWeights);
    jackpotTierWeights = capModuleTierWeights(jackpotTierWeights);
  }

  const familyWeights = ov?.familyWeights
    ? { ...ov.familyWeights }
    : { ...DEFAULT_MYSTERY_BOX_FAMILY_WEIGHTS[row.content] };

  return {
    jackpotPct,
    normalTierWeights,
    jackpotTierWeights,
    amountMin,
    amountMax,
    familyWeights,
  };
}

export function getMysteryBoxRowById(
  rowId: string,
  cfg?: MysteryBoxesConfig
): MysteryBoxRow | undefined {
  const resolved = cfg ?? DEFAULT_MYSTERY_BOXES_CONFIG;
  return resolved.rows.find((r) => r.id === rowId);
}

export function getMysteryBoxName(
  row: MysteryBoxRow,
  cfg: MysteryBoxesConfig = DEFAULT_MYSTERY_BOXES_CONFIG,
  lang: 'vi' | 'en' = 'vi'
): string {
  const eff = getEffectiveMysteryBoxStats(row, cfg);
  const contentLabel = MYSTERY_BOX_CONTENT_LABELS[row.content][lang];
  const gradeLabel = MYSTERY_BOX_GRADE_LABELS[row.grade][lang];
  if (lang === 'en') {
    return `${contentLabel} Box - ${gradeLabel} (${eff.jackpotPct}%)`;
  }
  return `Hòm ${contentLabel} - ${gradeLabel} (${eff.jackpotPct}%)`;
}

function formatTierRange(weights: Record<number, number>): string {
  const tiers = Object.entries(weights)
    .filter(([, w]) => Number(w) > 0)
    .map(([k]) => Math.round(Number(k)))
    .filter((t) => t >= 1 && t <= 5)
    .sort((a, b) => a - b);
  if (tiers.length === 0) return 'T1';
  const minT = tiers[0];
  const maxT = tiers[tiers.length - 1];
  return minT === maxT ? `T${minT}` : `T${minT}-T${maxT}`;
}

export function getMysteryBoxDescription(
  row: MysteryBoxRow,
  cfg: MysteryBoxesConfig = DEFAULT_MYSTERY_BOXES_CONFIG,
  lang: 'vi' | 'en' = 'vi'
): string {
  if (row.content === 'nano') {
    return lang === 'en'
      ? 'Nano materials are not yet in the game'
      : 'Vật liệu nano chưa có trong game';
  }
  const eff = getEffectiveMysteryBoxStats(row, cfg);
  const jackpotRange = formatTierRange(eff.jackpotTierWeights);
  const normalRange = formatTierRange(eff.normalTierWeights);
  const qtyText =
    eff.amountMin === eff.amountMax
      ? `${eff.amountMin}`
      : `${eff.amountMin}~${eff.amountMax}`;

  const parts: string[] = [];
  if (lang === 'en') {
    parts.push(
      `${eff.jackpotPct}% chance for ${jackpotRange}, otherwise ${normalRange}`
    );
    parts.push(`qty ${qtyText}`);
  } else {
    parts.push(
      `${eff.jackpotPct}% ra bậc ${jackpotRange}, còn lại ${normalRange}`
    );
    parts.push(`số lượng ${qtyText}`);
  }

  if (row.content === 'the') {
    const totalW = Object.values(eff.familyWeights).reduce(
      (sum, w) => sum + (Number.isFinite(w) && w > 0 ? w : 0),
      0
    );
    const buffW = Math.max(0, Number(eff.familyWeights.buff ?? 0));
    if (totalW > 0 && buffW > 0) {
      const buffPct = Math.round((buffW / totalW) * 100);
      parts.push(lang === 'en' ? `buff card ${buffPct}%` : `thẻ buff ${buffPct}%`);
    }
  }

  return parts.join(' · ');
}
