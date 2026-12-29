import { getRosterById } from '../data/characterRoster';
import { DEFAULT_MANAGER_EFFECTS } from '../data/managerEffects';
import type {
  AdminConfig,
  BaseEffectRow,
  BaseLifeConfig,
  BaseRuntimeState,
  NationBuffEffectItem,
  NationBuffEffectPolarity,
  NationConfig,
  NationPolicyEffect,
  PilotAccount,
} from '../types/game';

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
  { key: 'shieldPctBoth', labelVi: 'Khiên phòng thủ căn cứ', labelEn: 'Base shield bonus', unit: '%', status: 'active' },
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
  { key: 'presencePct', labelVi: 'Hiện diện an ninh', labelEn: 'Security presence', unit: '%', status: 'active' },
  { key: 'pirateUnansweredPct', labelVi: 'Phạt cướp biển bỏ ngỏ', labelEn: 'Unanswered pirate penalty', unit: '%', status: 'active' },
  { key: 'raidWarnDaysPlus', labelVi: 'Báo trước raid thêm', labelEn: 'Extra raid warning', unit: 'ngày', status: 'active' },
  { key: 'raidWarnDays', labelVi: 'Cảnh báo tập kích trước', labelEn: 'Raid warning days', unit: 'ngày', status: 'active' },
  { key: 'intelRangePlus', labelVi: 'Tầm tình báo', labelEn: 'Intel range', unit: '', status: 'active' },
  { key: 'revealHidden', labelVi: 'Phát hiện ẩn', labelEn: 'Reveal hidden', unit: '', status: 'active' },
  { key: 'rankMult_si_khi', labelVi: 'Hệ số rank Sĩ khí (x100)', labelEn: 'Morale rank mult (x100)', unit: '%', status: 'active' },
  { key: 'rankMult_canh_giac', labelVi: 'Hệ số rank Cảnh giác (x100)', labelEn: 'Vigilance rank mult (x100)', unit: '%', status: 'active' },
  { key: 'rankMult_cong_su', labelVi: 'Hệ số rank Công sự (x100)', labelEn: 'Fortification rank mult (x100)', unit: '%', status: 'active' },
  { key: 'rankMult_tiep_te', labelVi: 'Hệ số rank Tiếp tế (x100)', labelEn: 'Supply rank mult (x100)', unit: '%', status: 'active' },
  { key: 'rankMult_hau_thuan', labelVi: 'Hệ số rank Hậu thuẫn (x100)', labelEn: 'Backing rank mult (x100)', unit: '%', status: 'active' },
  { key: 'rankMult_tuan_phong', labelVi: 'Hệ số rank Tuần phòng (x100)', labelEn: 'Patrol rank mult (x100)', unit: '%', status: 'active' },
  { key: 'rankMult_truy_quet', labelVi: 'Hệ số rank Truy quét (x100)', labelEn: 'Sweep rank mult (x100)', unit: '%', status: 'active' },
  { key: 'atkPctAssault', labelVi: 'ATK khi công căn cứ', labelEn: 'Assault ATK', unit: '%', status: 'active' },
  { key: 'defPctOwnBases', labelVi: 'DEF tại căn cứ mình', labelEn: 'Own-base DEF', unit: '%', status: 'active' },
  { key: 'siegeDealtPct', labelVi: 'Sát thương vây gây ra', labelEn: 'Siege damage dealt', unit: '%', status: 'active' },
  { key: 'siegeTakenPct', labelVi: 'Sát thương vây nhận vào', labelEn: 'Siege damage taken', unit: '%', status: 'active' },
  { key: 'commitShiftAll_assault', labelVi: 'Huy động: Công (tất cả)', labelEn: 'Commit: Assault (all)', unit: 'điểm', status: 'active' },
  { key: 'commitShiftAll_defend', labelVi: 'Huy động: Thủ (tất cả)', labelEn: 'Commit: Defend (all)', unit: 'điểm', status: 'active' },
  { key: 'commitShiftAll_patrol', labelVi: 'Huy động: Tuần tra (tất cả)', labelEn: 'Commit: Patrol (all)', unit: 'điểm', status: 'active' },
  { key: 'commitShiftAll_pirate', labelVi: 'Huy động: Diệt cướp (tất cả)', labelEn: 'Commit: Anti-pirate (all)', unit: 'điểm', status: 'active' },
  { key: 'commitBudgetDelta', labelVi: 'Ngân sách huy động', labelEn: 'Commit budget delta', unit: 'điểm', status: 'active' },
  { key: 'securityPresencePct', labelVi: 'Hiện diện an ninh', labelEn: 'Security presence', unit: '%', status: 'active' },
  { key: 'pirateUnansweredPenaltyPct', labelVi: 'Phạt cướp biển bỏ ngỏ', labelEn: 'Unanswered pirate penalty', unit: '%', status: 'active' },
  { key: 'siegeShieldMaxPct', labelVi: 'Khiên tối đa căn cứ', labelEn: 'Max base siege shield', unit: '%', status: 'active' },
  { key: 'siegeHpPlus', labelVi: 'HP cộng thêm căn cứ', labelEn: 'Flat base siege HP', unit: '', status: 'active' },
  { key: 'managerSeatsPlus', labelVi: 'Ghế quản lý thêm', labelEn: 'Extra manager seats', unit: '', status: 'active' },
  { key: 'buildQueuePlus', labelVi: 'Đội xây dựng thêm', labelEn: 'Extra build crews', unit: '', status: 'active' },
  { key: 'popCapPct', labelVi: 'Sức chứa dân số', labelEn: 'Population cap', unit: '%', status: 'active' },
  { key: 'repairDays', labelVi: 'Ngày sửa tàu', labelEn: 'Repair days', unit: 'ngày', status: 'active' },
  { key: 'supportBarracks', labelVi: 'Doanh trại hỗ trợ', labelEn: 'Support barracks', unit: '', status: 'active' },
  { key: 'supportSlots', labelVi: 'Ô hỗ trợ', labelEn: 'Support slots', unit: '', status: 'active' },
  { key: 'enemyShipPct', labelVi: 'Tỉ lệ tàu địch', labelEn: 'Enemy ship rate', unit: '%', status: 'active' },
  { key: 'spareGearSlots', labelVi: 'Ô GEAR dự phòng', labelEn: 'Spare GEAR slots', unit: '', status: 'active' },
  { key: 'subGate', labelVi: 'Cổng phụ không gian', labelEn: 'Subspace aux gate', unit: '', status: 'active' },

  // P2-2 / P2-3 ACTIVE + LATER keys
  { key: 'marketTaxPct', labelVi: 'Thuế thị trường', labelEn: 'Market tax', unit: '%', status: 'active' },
  { key: 'nmOutputPct', labelVi: 'Sản lượng NM', labelEn: 'NM output', unit: '%', status: 'active' },
  { key: 'industryOutputPct', labelVi: 'Sản lượng công nghiệp', labelEn: 'Industry output', unit: '%', status: 'active' },
  { key: 'mineCostPct', labelVi: 'Chi phí khai thác', labelEn: 'Mining cost', unit: '%', status: 'later' },
  { key: 'storageCapPct', labelVi: 'Sức chứa kho', labelEn: 'Storage capacity', unit: '%', status: 'later' },
  { key: 'shareSpeedPct', labelVi: 'Tốc độ chia sẻ kho', labelEn: 'Warehouse share speed', unit: '%', status: 'active' },
  { key: 'transportSpeedPct', labelVi: 'Tốc độ vận chuyển', labelEn: 'Transport speed', unit: '%', status: 'active' },
  { key: 'happinessPlus', labelVi: 'Độ hài lòng', labelEn: 'Happiness', unit: 'điểm', status: 'active' },
  { key: 'loyaltyPlus', labelVi: 'Độ gắn bó', labelEn: 'Loyalty', unit: 'điểm', status: 'active' },
  { key: 'refugeeIntakePct', labelVi: 'Tiếp nhận tị nạn', labelEn: 'Refugee intake', unit: '%', status: 'active' },
  { key: 'maxTaxStepMinus', labelVi: 'Giảm bước tăng thuế', labelEn: 'Max tax step minus', unit: 'điểm', status: 'later' },
  // P2-2 active NM keys + P2-3 active tax/jobs/welfare keys + P2-1b later keys
  { key: 'nmPerMonth', labelVi: 'Vật liệu nano/tháng', labelEn: 'Nano Material/month', unit: '', status: 'active' },
  { key: 'nmIndustryPerMonth', labelVi: 'NM công nghiệp/tháng', labelEn: 'Industrial NM/month', unit: '', status: 'active' },
  { key: 'nmStorageCapPlus', labelVi: 'Sức chứa kho NM thêm', labelEn: 'Extra NM storage cap', unit: '', status: 'active' },
  { key: 'gearPerMonth', labelVi: 'GEAR sản xuất/tháng', labelEn: 'GEAR produced/month', unit: '', status: 'active' },
  { key: 'gearLevelPlus', labelVi: 'Cấp GEAR thêm', labelEn: 'Extra GEAR level', unit: '', status: 'active' },
  { key: 'taxOutputPct', labelVi: 'Sản lượng thuế', labelEn: 'Tax output', unit: '%', status: 'active' },
  { key: 'nationInterestPct', labelVi: 'Lãi suất quỹ quốc gia', labelEn: 'Nation fund interest', unit: '%', status: 'active' },
  { key: 'groupOutputPct.mining', labelVi: 'Sản lượng ngành khai thác', labelEn: 'Mining group output', unit: '%', status: 'active' },
  { key: 'groupOutputPct.industry', labelVi: 'Sản lượng ngành công nghiệp', labelEn: 'Industry group output', unit: '%', status: 'active' },
  { key: 'groupOutputPct.trade', labelVi: 'Sản lượng ngành thương mại', labelEn: 'Trade group output', unit: '%', status: 'active' },
  { key: 'groupOutputPct.service', labelVi: 'Sản lượng ngành dịch vụ', labelEn: 'Service group output', unit: '%', status: 'active' },
  { key: 'groupOutputPct.leisure', labelVi: 'Sản lượng ngành giải trí', labelEn: 'Leisure group output', unit: '%', status: 'active' },
  { key: 'groupOutputPct.research', labelVi: 'Sản lượng ngành nghiên cứu', labelEn: 'Research group output', unit: '%', status: 'active' },
  { key: 'groupOutputPct.military', labelVi: 'Sản lượng ngành quân sự', labelEn: 'Military group output', unit: '%', status: 'active' },
  { key: 'welfareNationPayPct', labelVi: 'Quốc gia trả phí an sinh', labelEn: 'Nation welfare cost share', unit: '%', status: 'active' },
  { key: 'welfareCancelPct', labelVi: 'Tỉ lệ xóa phạt thất nghiệp', labelEn: 'Unemployment penalty cancel', unit: '%', status: 'active' },
  { key: 'civilGraduatesPerLevelMonth', labelVi: 'Phi công dân sự tốt nghiệp/cấp/tháng', labelEn: 'Civil graduates/level/month', unit: '', status: 'later' },
  { key: 'civilLevelOffset', labelVi: 'Lệch cấp phi công dân sự', labelEn: 'Civil pilot level offset', unit: '', status: 'later' },
  { key: 'civilPromoteChancePct', labelVi: 'Tỉ lệ thăng cấp phi công dân sự', labelEn: 'Civil pilot promote chance', unit: '%', status: 'later' },
  { key: 'transportFleets', labelVi: 'Đoàn vận tải', labelEn: 'Transport fleets', unit: '', status: 'active' },
  { key: 'campCapacityPct', labelVi: 'Sức chứa trại tạm cư', labelEn: 'Temporary camp capacity', unit: '%', status: 'active' },
  // EVENT3-ALL active + later keys
  { key: 'battleCrPct', labelVi: 'Credit thắng trận', labelEn: 'Battle Credits', unit: '%', status: 'active' },
  { key: 'battleWpPct', labelVi: 'WP thắng trận', labelEn: 'Battle WP', unit: '%', status: 'active' },
  { key: 'battleExpPct', labelVi: 'EXP thắng trận', labelEn: 'Battle EXP', unit: '%', status: 'active' },
  { key: 'baseWpIncomePct', labelVi: 'WP căn cứ hàng tháng', labelEn: 'Monthly base WP', unit: '%', status: 'active' },
  { key: 'securityPerDay', labelVi: 'An ninh mỗi ngày', labelEn: 'Security per day', unit: 'điểm', status: 'active' },
  { key: 'gearSale', labelVi: 'Giá bán GEAR', labelEn: 'GEAR sale price', unit: '%', status: 'active' },
  { key: 'gearOutput', labelVi: 'Sản lượng GEAR', labelEn: 'GEAR output', unit: '%', status: 'active' },
  { key: 'upkeep', labelVi: 'Chi phí duy trì', labelEn: 'Maintenance upkeep', unit: '%', status: 'active' },
  { key: 'donationPct', labelVi: 'Quyên góp quỹ xã hội', labelEn: 'Social fund donations', unit: '%', status: 'active' },
  { key: 'nationIncome', labelVi: 'Thu nhập quốc gia', labelEn: 'Nation income', unit: '%', status: 'active' },
  { key: 'buildingOutput', labelVi: 'Sản lượng công trình', labelEn: 'Building output', unit: '%', status: 'active' },
  { key: 'buyPrice', labelVi: 'Giá mua hàng', labelEn: 'Purchase price', unit: '%', status: 'active' },
  { key: 'candidateChance', labelVi: 'Tỉ lệ ứng viên mới', labelEn: 'Candidate chance', unit: '%', status: 'active' },
  { key: 'candidateCount', labelVi: 'Số ứng viên mới', labelEn: 'Candidate count', unit: '%', status: 'active' },
  { key: 'patrolFreqMult', labelVi: 'Tần suất tuần tra', labelEn: 'Patrol frequency', unit: 'x', status: 'active' },
  { key: 'patrolGearPlus', labelVi: 'GEAR tuần tra thêm', labelEn: 'Extra patrol GEAR', unit: '', status: 'active' },
  { key: 'stationedExtendDays', labelVi: 'Gia hạn đồn trú', labelEn: 'Stationed extend', unit: 'ngày', status: 'active' },
  { key: 'welfareLevel', labelVi: 'Mức an sinh xã hội', labelEn: 'Welfare level', unit: '%', status: 'active' },
  { key: 'stationedArrival', labelVi: 'Tỉ lệ nhóm đồn trú ghé', labelEn: 'Stationed group arrival', unit: '%', status: 'later' },
  { key: 'nationFleetChance', labelVi: 'Tỉ lệ hạm đội quốc gia ghé', labelEn: 'Nation fleet visit chance', unit: '%', status: 'later' },
  { key: 'idleFreelancers', labelVi: 'Phi công tự do nhàn rỗi', labelEn: 'Idle freelancers', unit: '', status: 'active' },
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

export const LOWER_IS_BETTER_EFFECT_KEYS: ReadonlySet<string> = new Set([
  'supplyDecayPct',
  'garrisonUpkeepPct',
  'tensionRatePct',
  'raidChancePct',
  'siegeTakenPct',
  'siegeDamageTakenPct',
  'pirateUnansweredPenaltyPct',
  'pirateUnansweredPct',
  'repairFeePct',
  'repairDays',
  'repairTimePct',
  'recruitCostPct',
  'supplyCostPct',
  'buildTimePct',
  'buildCostPct',
  'deathPct',
  'pairTensionPct',
  'marketTaxPct',
  'mineCostPct',
  'pirateMult',
  'upkeep',
  'buyPrice',
]);

export function getEffectPolarity(
  key: string,
  value: number
): NationBuffEffectPolarity {
  if (!Number.isFinite(value)) return 'neutral';
  if (key.startsWith('rankMult_')) {
    if (value > 100) return 'good';
    if (value < 100) return 'bad';
    return 'neutral';
  }
  if (key === 'pirateMult') {
    if (value > 1) return 'bad';
    if (value < 1) return 'good';
    return 'neutral';
  }
  if (value === 0) return 'neutral';
  if (LOWER_IS_BETTER_EFFECT_KEYS.has(key)) {
    return value < 0 ? 'good' : 'bad';
  }
  return value > 0 ? 'good' : 'bad';
}

export function getEffectDirection(
  key: string,
  value: number
): 'up' | 'down' | 'flat' {
  if (!Number.isFinite(value)) return 'flat';
  if (key.startsWith('rankMult_')) {
    if (value > 100) return 'up';
    if (value < 100) return 'down';
    return 'flat';
  }
  if (key === 'pirateMult') {
    if (value > 1) return 'up';
    if (value < 1) return 'down';
    return 'flat';
  }
  if (value > 0) return 'up';
  if (value < 0) return 'down';
  return 'flat';
}

export function formatEffectDisplayLabel(
  key: string,
  lang: 'vi' | 'en' = 'vi'
): string {
  const meta = EFFECT_KEY_MAP.get(key);
  if (!meta) return key;
  const raw = lang === 'en' ? meta.labelEn : meta.labelVi;
  if (key.startsWith('rankMult_')) {
    return raw.replace(/\s*\(x100\)$/i, '');
  }
  return raw;
}

export function formatEffectDisplayValue(
  key: string,
  value: number,
  lang: 'vi' | 'en' = 'vi'
): string {
  const val = Number.isFinite(value) ? value : 0;
  if (key.startsWith('rankMult_')) {
    const mult = Math.round((val / 100) * 1000) / 1000;
    const numStr = Number(mult.toFixed(2)).toString();
    return `x${lang === 'en' ? numStr : numStr.replace('.', ',')}`;
  }
  const meta = EFFECT_KEY_MAP.get(key);
  const unit = meta?.unit ?? '';
  if (unit === 'x') {
    const numStr = Number(val.toFixed(2)).toString();
    return `x${lang === 'en' ? numStr : numStr.replace('.', ',')}`;
  }
  const sign = val > 0 ? '+' : '';
  if (unit === '%' || unit === '') {
    return `${sign}${val}${unit}`;
  }
  const unitDisplay =
    lang === 'en'
      ? unit === 'ngày'
        ? 'd'
        : unit === 'điểm'
          ? 'pts'
          : unit
      : unit;
  return `${sign}${val} ${unitDisplay}`;
}

export function buildPolicyEffectItems(
  effects: readonly NationPolicyEffect[],
  lang: 'vi' | 'en' = 'vi'
): NationBuffEffectItem[] {
  const out: NationBuffEffectItem[] = [];
  for (const row of effects) {
    if (!row || typeof row.key !== 'string' || !Number.isFinite(row.value)) {
      continue;
    }
    const key = row.key.trim();
    if (!key) continue;
    out.push({
      key,
      label: formatEffectDisplayLabel(key, lang),
      valueText: formatEffectDisplayValue(key, row.value, lang),
      polarity: getEffectPolarity(key, row.value),
      direction: getEffectDirection(key, row.value),
    });
  }
  return out;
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

export type BaseEffectAdminConfigInput =
  | Partial<Omit<AdminConfig, 'nation' | 'baseLife'>> & {
      nation?: Partial<NationConfig> | null;
      baseLife?: Partial<BaseLifeConfig> | null;
    }
  | null
  | undefined;

export type BaseEffectProvider = (
  pilot: PilotAccount,
  sectorId: string,
  adminConfig?: BaseEffectAdminConfigInput
) => BaseEffectRow[];

const baseEffectProviders = new Map<string, BaseEffectProvider>();

export function registerBaseEffectProvider(
  name: string,
  fn: BaseEffectProvider
): void {
  const key = name.trim();
  if (!key) return;
  baseEffectProviders.set(key, fn);
}

export function unregisterBaseEffectProvider(name: string): void {
  baseEffectProviders.delete(name.trim());
}

export function getRegisteredBaseEffectProviderNames(): string[] {
  return Array.from(baseEffectProviders.keys());
}

export function sanitizeBaseEffectRows(
  raw: unknown
): BaseEffectRow[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: BaseEffectRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<BaseEffectRow>;
    if (
      typeof row.key !== 'string' ||
      row.key.trim().length === 0 ||
      typeof row.value !== 'number' ||
      !Number.isFinite(row.value) ||
      typeof row.src !== 'string' ||
      row.src.trim().length === 0
    ) {
      continue;
    }
    out.push({
      key: row.key.trim(),
      value: row.value,
      src: row.src.trim(),
    });
  }
  return out.length > 0 ? out : undefined;
}

function effectRowsEqual(
  a: readonly BaseEffectRow[] | undefined,
  b: readonly BaseEffectRow[] | undefined
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].key !== b[i].key ||
      a[i].value !== b[i].value ||
      a[i].src !== b[i].src
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Recomputes cached `life.effectRows` for every base that has a `life` object
 * by running all registered base effect providers.
 * Empty list removes `effectRows` so saves without active effects stay identical.
 */
export function refreshBaseEffects(
  pilot: PilotAccount,
  adminConfig?: BaseEffectAdminConfigInput
): PilotAccount {
  const baseStates = pilot.baseStates;
  if (!baseStates || typeof baseStates !== 'object') return pilot;

  let changed = false;
  let nextBaseStates: Record<string, BaseRuntimeState> | null = null;

  for (const [sectorId, bs] of Object.entries(baseStates)) {
    if (!bs || !bs.life) continue;

    const collected: BaseEffectRow[] = [];
    for (const provider of baseEffectProviders.values()) {
      const produced = provider(pilot, sectorId, adminConfig);
      if (!Array.isArray(produced) || produced.length === 0) continue;
      for (const row of produced) {
        if (
          !row ||
          typeof row.key !== 'string' ||
          row.key.trim().length === 0 ||
          typeof row.value !== 'number' ||
          !Number.isFinite(row.value) ||
          typeof row.src !== 'string' ||
          row.src.trim().length === 0
        ) {
          continue;
        }
        collected.push({
          key: row.key.trim(),
          value: row.value,
          src: row.src.trim(),
        });
      }
    }

    const nextRows = collected.length > 0 ? collected : undefined;
    const prevRows = bs.life.effectRows;
    if (effectRowsEqual(prevRows, nextRows)) continue;

    if (!nextBaseStates) {
      nextBaseStates = { ...baseStates };
    }
    if (nextRows) {
      nextBaseStates[sectorId] = {
        ...bs,
        life: {
          ...bs.life,
          effectRows: nextRows,
        },
      };
    } else {
      const { effectRows: _removed, ...restLife } = bs.life;
      nextBaseStates[sectorId] = {
        ...bs,
        life: restLife,
      };
    }
    changed = true;
  }

  if (!changed || !nextBaseStates) return pilot;
  return {
    ...pilot,
    baseStates: nextBaseStates,
  };
}

export interface BaseEffectBreakdownRow {
  src: string;
  key: string;
  value: number;
  active: boolean;
}

/**
 * Returns UI-ready breakdown rows from cached `life.effectRows`,
 * marking active keys as `active: true` and PHẦN 2 / unknown keys as `active: false`.
 */
export function getBaseEffectBreakdown(
  life: { effectRows?: readonly BaseEffectRow[] } | null | undefined
): BaseEffectBreakdownRow[] {
  const rows = life?.effectRows;
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const out: BaseEffectBreakdownRow[] = [];
  for (const row of rows) {
    if (
      !row ||
      typeof row.key !== 'string' ||
      row.key.trim().length === 0 ||
      typeof row.value !== 'number' ||
      !Number.isFinite(row.value) ||
      typeof row.src !== 'string' ||
      row.src.trim().length === 0
    ) {
      continue;
    }
    const key = row.key.trim();
    out.push({
      src: row.src.trim(),
      key,
      value: row.value,
      active: isEffectActive(key),
    });
  }
  return out;
}


