import { getRosterById } from '../data/characterRoster';
import { DEFAULT_MANAGER_EFFECTS } from '../data/managerEffects';
import type { NationConfig, NationPolicyEffect } from '../types/game';

export type EffectKeyUnit = '%' | 'điểm' | 'ngày' | 'x' | '';
export type EffectKeyStatus = 'active' | 'later';

export interface EffectKeyMeta {
  key: string;
  labelVi: string;
  labelEn: string;
  unit: EffectKeyUnit;
  status: EffectKeyStatus;
}

export const EFFECT_KEYS: readonly EffectKeyMeta[] = [
  // ACTIVE (32)
  { key: 'incomePct', labelVi: 'Thu nhập căn cứ', labelEn: 'Base income', unit: '%', status: 'active' },
  { key: 'supplyDecayPct', labelVi: 'Hao tiếp tế', labelEn: 'Supply decay', unit: '%', status: 'active' },
  { key: 'popGrowthPct', labelVi: 'Tăng dân số', labelEn: 'Population growth', unit: '%', status: 'active' },
  { key: 'attractionPct', labelVi: 'Sức hút nhập cư', labelEn: 'Migration attraction', unit: '%', status: 'active' },
  { key: 'repairFeePct', labelVi: 'Phí sửa tàu', labelEn: 'Repair fee', unit: '%', status: 'active' },
  { key: 'repairDaysMinus', labelVi: 'Giảm ngày sửa', labelEn: 'Repair days minus', unit: 'ngày', status: 'active' },
  { key: 'garrisonCapPlus', labelVi: 'Thêm ô đồn trú', labelEn: 'Extra garrison slots', unit: '', status: 'active' },
  { key: 'chiVienPct', labelVi: 'Tỉ lệ chi viện', labelEn: 'Reinforcement chance', unit: '%', status: 'active' },
  { key: 'tensionRatePct', labelVi: 'Tốc độ căng thẳng', labelEn: 'Tension rate', unit: '%', status: 'active' },
  { key: 'defPct', labelVi: 'Phòng thủ căn cứ', labelEn: 'Base defense', unit: '%', status: 'active' },
  { key: 'pirateMult', labelVi: 'Hệ số cướp biển', labelEn: 'Pirate multiplier', unit: 'x', status: 'active' },
  { key: 'siegeShieldRegenPct', labelVi: 'Hồi Khiên khi bị vây', labelEn: 'Siege shield regen', unit: '%', status: 'active' },
  { key: 'siegeDamageTakenPct', labelVi: 'HP căn cứ mất khi bị vây', labelEn: 'Siege damage taken', unit: '%', status: 'active' },
  { key: 'siegeHpMaxPct', labelVi: 'HP tối đa căn cứ', labelEn: 'Max base siege HP', unit: '%', status: 'active' },
  { key: 'garrisonUpkeepPct', labelVi: 'Phí duy trì đồn trú', labelEn: 'Garrison upkeep', unit: '%', status: 'active' },
  { key: 'garrisonCapPct', labelVi: 'Sức chứa đồn trú', labelEn: 'Garrison capacity', unit: '%', status: 'active' },
  { key: 'garrisonRepairPct', labelVi: 'Tốc độ sửa đồn trú', labelEn: 'Garrison repair speed', unit: '%', status: 'active' },
  { key: 'recruitCostPct', labelVi: 'Chi phí tuyển quân', labelEn: 'Recruit cost', unit: '%', status: 'active' },
  { key: 'supplyCostPct', labelVi: 'Giá mua tiếp tế', labelEn: 'Supply cost', unit: '%', status: 'active' },
  { key: 'supplyCapPlus', labelVi: 'Sức chứa tiếp tế', labelEn: 'Supply cap bonus', unit: '', status: 'active' },
  { key: 'buildTimePct', labelVi: 'Thời gian xây dựng', labelEn: 'Build time', unit: '%', status: 'active' },
  { key: 'buildCostPct', labelVi: 'Chi phí xây dựng', labelEn: 'Build cost', unit: '%', status: 'active' },
  { key: 'deathPct', labelVi: 'Tỉ lệ tử vong dân', labelEn: 'Death rate', unit: '%', status: 'active' },
  { key: 'baseSharePlusPct', labelVi: 'Phần giữ lại căn cứ', labelEn: 'Base income share', unit: '%', status: 'active' },
  { key: 'raidChancePct', labelVi: 'Tỉ lệ bị tập kích', labelEn: 'Raid chance', unit: '%', status: 'active' },
  { key: 'pairTensionPct', labelVi: 'Căng thẳng tuyến biên', labelEn: 'Pair tension', unit: '%', status: 'active' },
  { key: 'securityOffset', labelVi: 'Điểm an ninh nền', labelEn: 'Security offset', unit: 'điểm', status: 'active' },
  { key: 'securityCalmPct', labelVi: 'Giảm bất ổn', labelEn: 'Security calming', unit: '%', status: 'active' },
  { key: 'securityDeltaPerUpdate', labelVi: 'An ninh mỗi lượt', labelEn: 'Security per update', unit: 'điểm', status: 'active' },
  { key: 'raidWarnDaysPlus', labelVi: 'Báo trước raid thêm', labelEn: 'Extra raid warning', unit: 'ngày', status: 'active' },
  { key: 'intelRangePlus', labelVi: 'Tầm tình báo', labelEn: 'Intel range', unit: '', status: 'active' },
  { key: 'revealHidden', labelVi: 'Phát hiện ẩn', labelEn: 'Reveal hidden', unit: '', status: 'active' },

  // LATER (PHẦN 2: stored & shown as waiting for PHẦN 2, never converted) (11)
  { key: 'marketTaxPct', labelVi: 'Thuế thị trường', labelEn: 'Market tax', unit: '%', status: 'later' },
  { key: 'nmOutputPct', labelVi: 'Sản lượng NM', labelEn: 'NM output', unit: '%', status: 'later' },
  { key: 'industryOutputPct', labelVi: 'Sản lượng công nghiệp', labelEn: 'Industry output', unit: '%', status: 'later' },
  { key: 'mineCostPct', labelVi: 'Chi phí khai thác', labelEn: 'Mining cost', unit: '%', status: 'later' },
  { key: 'storageCapPct', labelVi: 'Sức chứa kho', labelEn: 'Storage capacity', unit: '%', status: 'later' },
  { key: 'shareSpeedPct', labelVi: 'Tốc độ chia sẻ kho', labelEn: 'Warehouse share speed', unit: '%', status: 'later' },
  { key: 'transportSpeedPct', labelVi: 'Tốc độ vận chuyển', labelEn: 'Transport speed', unit: '%', status: 'later' },
  { key: 'happinessPlus', labelVi: 'Độ hài lòng', labelEn: 'Happiness', unit: 'điểm', status: 'later' },
  { key: 'loyaltyPlus', labelVi: 'Độ gắn bó', labelEn: 'Loyalty', unit: 'điểm', status: 'later' },
  { key: 'refugeeIntakePct', labelVi: 'Tiếp nhận tị nạn', labelEn: 'Refugee intake', unit: '%', status: 'later' },
  { key: 'maxTaxStepMinus', labelVi: 'Giảm bước tăng thuế', labelEn: 'Max tax step minus', unit: 'điểm', status: 'later' },
];

const EFFECT_KEY_MAP = new Map<string, EffectKeyMeta>(
  EFFECT_KEYS.map((entry) => [entry.key, entry])
);

export function getEffectKeyMeta(key: string): EffectKeyMeta | undefined {
  return EFFECT_KEY_MAP.get(key);
}

export function isEffectActive(key: string): boolean {
  return EFFECT_KEY_MAP.get(key)?.status === 'active';
}

export function getManagerEffectRows(
  characterId: string,
  cfg?: Pick<NationConfig, 'managerEffects'> | null
): NationPolicyEffect[] {
  if (!characterId) return [];
  const char = getRosterById(characterId);
  if (!char) return [];

  let vssCode = '';
  if (char.group === 'vss_manager') {
    vssCode = char.code;
  } else if (char.group === 'enemy_manager') {
    const mirror = char.mirrorOf ? getRosterById(char.mirrorOf) : undefined;
    vssCode = mirror?.code ?? '';
  } else {
    return [];
  }

  if (!vssCode) return [];

  const fromCfg = cfg?.managerEffects?.[vssCode];
  const source = Array.isArray(fromCfg)
    ? fromCfg
    : DEFAULT_MANAGER_EFFECTS[vssCode];
  if (!Array.isArray(source)) return [];

  return source
    .filter(
      (row) =>
        row &&
        typeof row.key === 'string' &&
        row.key.trim().length > 0 &&
        Number.isFinite(row.value)
    )
    .map((row) => ({ key: row.key.trim(), value: row.value }));
}

export interface SummedEffectsResult {
  active: Partial<Record<string, number>>;
  later: NationPolicyEffect[];
}

export function sumEffectRows(
  rows: readonly NationPolicyEffect[]
): SummedEffectsResult {
  const active: Partial<Record<string, number>> = {};
  const later: NationPolicyEffect[] = [];

  for (const row of rows) {
    if (!row || typeof row.key !== 'string' || !Number.isFinite(row.value)) {
      continue;
    }
    const key = row.key.trim();
    if (!key) continue;

    if (isEffectActive(key)) {
      if (key === 'pirateMult') {
        const prev = active.pirateMult;
        const next = prev === undefined ? row.value : prev * row.value;
        active.pirateMult = Math.round(next * 1_000_000) / 1_000_000;
      } else if (key === 'revealHidden' || key === 'intelRangePlus') {
        const prev = active[key];
        active[key] = prev === undefined ? row.value : Math.max(prev, row.value);
      } else {
        active[key] = (active[key] ?? 0) + row.value;
      }
    } else {
      later.push({ key, value: row.value });
    }
  }

  return { active, later };
}

export function formatEffectRow(
  row: NationPolicyEffect,
  lang: 'vi' | 'en' = 'vi'
): string {
  const meta = EFFECT_KEY_MAP.get(row.key);
  const label = meta
    ? lang === 'en'
      ? meta.labelEn
      : meta.labelVi
    : row.key;
  const unit = meta?.unit ?? '';
  const val = Number.isFinite(row.value) ? row.value : 0;

  if (unit === 'x') {
    return `${label} x${val}`;
  }

  const sign = val > 0 ? '+' : '';
  if (unit === '%' || unit === '') {
    return `${label} ${sign}${val}${unit}`;
  }
  const unitDisplay =
    lang === 'en'
      ? unit === 'ngày'
        ? 'd'
        : unit === 'điểm'
          ? 'pts'
          : unit
      : unit;
  return `${label} ${sign}${val} ${unitDisplay}`;
}
