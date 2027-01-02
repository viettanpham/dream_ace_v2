import { DEFAULT_BASE_BUILDINGS } from '../data/baseBuildings';
import {
  EVENT3_BAT_GIAN_DIEP_ID,
  EVENT3_DICH_BENH_ID,
  EVENT3_DINH_CONG_ID,
  EVENT3_DOAN_THUONG_NHAN_ID,
  EVENT3_HOI_CHO_GEAR_ID,
  EVENT3_LAN_SONG_NHAP_CU_ID,
  EVENT3_LE_HOI_MUA_VU_ID,
  EVENT3_MO_MOI_ID,
  EVENT3_NGAY_HOI_VIEC_LAM_ID,
  EVENT3_PHI_CONG_TRE_ID,
  EVENT3_SU_CO_CONG_TRINH_ID,
  EVENT3_THANG_MUA_SAM_ID,
  EVENT3_THANG_TRI_AN_ID,
  EVENT3_TO_CHUC_LE_HOI_ID,
  EVENT3_TUYEN_QUAN_ID,
} from '../data/events';
import { getActiveMap, getMapNodeById, getMapNodes } from '../data/maps';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeBuildingDef,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  EventInstance,
  Fleet,
  GameEvent,
  NationPolicyEffect,
  PilotAccount,
  SectorDefinition,
  WorldNewsEntry,
} from '../types/game';
import { computeBaseMonthlyUpkeep } from './baseEconomy';
import { refreshBaseEffects } from './baseEffects';
import { computeBuildingJobAllocations } from './baseJobs';
import {
  getTierPopCap,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMoodConfig,
} from './baseLifeConfig';
import {
  getEventsCatalog,
  upsertEventInstance,
} from './event3';
import { addIdleFreelancersToBase } from './civilForce';
import {
  formatEventEndDate,
  getEventLayer,
  getEventTrigger,
  pickAiEventScale,
  resolveEventScale,
  sanitizeEventScales,
  sanitizeEventSystemConfig,
  scaleEventEffects,
} from './events';
import { sanitizeWorldTimeConfig } from './migration';
import { sanitizeNationConfig } from './nationConfig';
import {
  appendNationLedger,
  createInboxItem,
  type InboxKindApplyContext,
  type InboxKindApplyResult,
  registerInboxKindHandler,
} from './nationInbox';
import { getBaseCampCapacity } from './refugeeCamp';
import {
  getOwnerDangerScore,
  getSecurityBandInfoForScore,
  scoreSameFactionDestination,
} from './residentMigration';
import { getHappinessView } from './residentMood';

const BASE_RANDOM_AND_CARD_ROW_IDS: readonly string[] = [
  EVENT3_LE_HOI_MUA_VU_ID,
  EVENT3_DICH_BENH_ID,
  EVENT3_DINH_CONG_ID,
  EVENT3_LAN_SONG_NHAP_CU_ID,
  EVENT3_MO_MOI_ID,
  EVENT3_SU_CO_CONG_TRINH_ID,
  EVENT3_DOAN_THUONG_NHAN_ID,
  EVENT3_PHI_CONG_TRE_ID,
  EVENT3_BAT_GIAN_DIEP_ID,
];

const BASE_PAID_ROW_IDS: readonly string[] = [
  EVENT3_TO_CHUC_LE_HOI_ID,
  EVENT3_HOI_CHO_GEAR_ID,
  EVENT3_TUYEN_QUAN_ID,
  EVENT3_NGAY_HOI_VIEC_LAM_ID,
  EVENT3_THANG_TRI_AN_ID,
  EVENT3_THANG_MUA_SAM_ID,
];

export type BaseEventCardChoiceId =
  | 'buy_medicine'
  | 'quarantine'
  | 'ignore'
  | 'rush_fix'
  | 'self_fix'
  | 'raise_welfare'
  | 'refuse'
  | 'interrogate'
  | 'exchange';

export type PaidBaseEventReason =
  | 'disabled'
  | 'not_found'
  | 'wrong_faction'
  | 'not_enough_cr'
  | 'needs_building'
  | 'cooldown'
  | 'needs_event_fund';

export interface PaidBaseEventQuote {
  ok: boolean;
  reason?: PaidBaseEventReason;
  rowId: string;
  scaleId: string;
  feeCr: number;
  baseFeeCr: number;
  isRepeatDoubled: boolean;
  fundBefore: number;
  fundAfter: number;
  eventFundBefore: number;
  eventFundRequired?: number;
  cooldownLeftDays: number;
  needsBuildingId?: string;
  scaledEffects: NationPolicyEffect[];
  durationDays: number;
  extendedNormalCount: number;
  extendedEliteCount: number;
}

export interface StartPaidBaseEventResult {
  ok: boolean;
  reason?: PaidBaseEventReason;
  feeCr: number;
  cooldownLeftDays?: number;
  eventFundRequired?: number;
  needsBuildingId?: string;
  instance?: EventInstance;
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

export interface ShoppingMonthDiscountResult {
  eligible: boolean;
  discountPct: number;
  discountCr: number;
  finalPriceCr: number;
  sellerSectorId?: string;
  pilot: PilotAccount;
}

function appendWorldNewsCapped(
  pilot: PilotAccount,
  entries: WorldNewsEntry[],
  newsSize = 80
): PilotAccount {
  if (entries.length === 0) return pilot;
  const cap = Math.max(10, Math.floor(newsSize));
  const merged = [...(pilot.worldNews ?? []), ...entries];
  return {
    ...pilot,
    worldNews: merged.length > cap ? merged.slice(merged.length - cap) : merged,
  };
}

function getBuildingCatalog(cfg: BaseLifeConfig): readonly BaseLifeBuildingDef[] {
  return cfg.buildings.catalog.length > 0
    ? cfg.buildings.catalog
    : DEFAULT_BASE_BUILDINGS;
}

function getBuildingLevel(life: BaseLifeState, buildingId: string): number {
  const found = (life.buildings ?? []).find((b) => b.id === buildingId);
  return found && Number.isFinite(found.level) ? Math.max(0, Math.floor(found.level)) : 0;
}

/**
 * Returns true if `buildingId` is currently paused by Sự cố công trình (`buildingPausedUntil`).
 */
export function isBuildingPaused(
  life: Pick<BaseLifeState, 'buildingPausedUntil'> | null | undefined,
  buildingId: string,
  worldDay?: number
): boolean {
  const until = life?.buildingPausedUntil?.[buildingId];
  if (typeof until !== 'number' || !Number.isFinite(until) || until <= 0) {
    return false;
  }
  if (typeof worldDay === 'number' && Number.isFinite(worldDay)) {
    return worldDay < until;
  }
  return true;
}

/**
 * Computes current-level build cost for a building (used for Sự cố công trình Sửa gấp = 50%).
 */
export function getCurrentLevelBuildingCost(
  buildingId: string,
  level: number,
  cfg: BaseLifeConfig
): number {
  const catalog = getBuildingCatalog(cfg);
  const def = catalog.find((d) => d.id === buildingId);
  if (!def) return 20000;
  const safeLv = Math.max(1, Math.floor(level));
  const idx = Math.min(safeLv - 1, Math.max(0, def.costByLevel.length - 1));
  const cost = def.costByLevel[idx] ?? def.costL1 ?? 20000;
  return Math.max(0, Math.round(cost));
}

function getBaseMonthlyUpkeepReserve(
  life: BaseLifeState,
  baseLifeCfg: BaseLifeConfig,
  adminConfig?: Partial<AdminConfig> | null
): { monthlyUpkeep: number; reserve: number } {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  const monthlyUpkeep = computeBaseMonthlyUpkeep(life, baseLifeCfg);
  const reserve = Math.max(0, Math.round(monthlyUpkeep * sysCfg.baseAutoFundMonthsUpkeep));
  return { monthlyUpkeep, reserve };
}

function getBaseHappinessValue(
  life: BaseLifeState,
  baseLifeCfg: BaseLifeConfig
): number {
  const moodCfg = sanitizeBaseLifeMoodConfig(baseLifeCfg.mood);
  return typeof life.happiness === 'number' && Number.isFinite(life.happiness)
    ? life.happiness
    : moodCfg.startHappiness;
}

function getBaseUnemploymentPct(
  life: BaseLifeState,
  node: SectorDefinition,
  baseLifeCfg: BaseLifeConfig,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const alloc = computeBuildingJobAllocations(
    life,
    node.baseType,
    baseLifeCfg,
    {
      baseTypesCfg: adminConfig?.baseTypes,
      baseTypeVariant: node.baseTypeVariant,
    }
  );
  if (alloc.workforce <= 0) return 0;
  return (alloc.unemployed / alloc.workforce) * 100;
}

function getBaseCampOccupancyPct(
  life: BaseLifeState,
  baseLifeCfg: BaseLifeConfig
): number {
  const campCount = Math.max(0, Math.floor(life.camp?.pop ?? 0));
  if (campCount <= 0) return 0;
  const tierIdx = Math.max(0, Math.min(baseLifeCfg.tiers.length - 1, Math.floor(life.tier) - 1));
  const maxPop = getTierPopCap(baseLifeCfg, baseLifeCfg.tiers[tierIdx]);
  const cap = getBaseCampCapacity(life, maxPop, baseLifeCfg);
  if (cap <= 0) return 100;
  return (campCount / cap) * 100;
}

function isTop20AttractionInFaction(
  pilot: PilotAccount,
  sectorId: string,
  faction: BaseFaction,
  baseLifeCfg: BaseLifeConfig,
  adminConfig?: Partial<AdminConfig> | null
): boolean {
  if (faction !== 'allied' && faction !== 'hostile') return false;
  const scored: { id: string; score: number }[] = [];
  for (const node of getMapNodes()) {
    const bs = pilot.baseStates?.[node.id];
    const fac = bs?.faction ?? node.initialFaction;
    if (fac !== faction || !bs?.life) continue;
    const score = scoreSameFactionDestination(
      bs.life,
      node,
      baseLifeCfg,
      adminConfig?.baseTypes
    );
    scored.push({ id: node.id, score });
  }
  if (scored.length === 0) return false;
  scored.sort((a, b) => b.score - a.score);
  const cutoff = Math.max(1, Math.ceil(scored.length * 0.2));
  return scored.slice(0, cutoff).some((entry) => entry.id === sectorId);
}

/**
 * Computes eligible random/card base event candidates and their adjusted weights for `sectorId`.
 */
export function getEligibleBaseEventWeights(
  pilot: PilotAccount,
  sectorId: string,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null
): { row: GameEvent; weight: number }[] {
  const node = getMapNodeById(sectorId);
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  if (!node || !bs || !life) return [];
  const faction: BaseFaction = bs.faction ?? node.initialFaction;
  if (faction !== 'allied' && faction !== 'hostile') return [];

  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const catalog = getEventsCatalog(adminConfig);
  const byId = new Map(catalog.map((e) => [e.id, e]));

  const happiness = getBaseHappinessValue(life, baseLifeCfg);
  const unempPct = getBaseUnemploymentPct(life, node, baseLifeCfg, adminConfig);
  const campOccPct = getBaseCampOccupancyPct(life, baseLifeCfg);
  const tramYTeLv = getBuildingLevel(life, 'tram_y_te');
  const dichVuLv = getBuildingLevel(life, 'dich_vu_dan_sinh');
  const moKhaiThacLv = getBuildingLevel(life, 'mo_khai_thac');
  const builtNotPaused = (life.buildings ?? []).filter(
    (b) => b.level > 0 && !isBuildingPaused(life, b.id, worldDay)
  );
  const dangerScore = getOwnerDangerScore(life, faction);
  const secBand = getSecurityBandInfoForScore(dangerScore, baseLifeCfg);

  const out: { row: GameEvent; weight: number }[] = [];

  for (const rowId of BASE_RANDOM_AND_CARD_ROW_IDS) {
    const row = byId.get(rowId);
    if (!row || !row.enabled) continue;
    if (getEventLayer(row) !== 'base') continue;

    let eligible = true;
    let weight = Math.max(0, row.weight ?? 10);

    switch (rowId) {
      case EVENT3_LE_HOI_MUA_VU_ID:
        eligible = happiness > 70;
        break;
      case EVENT3_DICH_BENH_ID:
        eligible = campOccPct > 80 || tramYTeLv <= 0;
        weight *= Math.max(0, 1 - 0.25 * tramYTeLv);
        break;
      case EVENT3_DINH_CONG_ID:
        eligible = unempPct > 20 || happiness < 30;
        break;
      case EVENT3_LAN_SONG_NHAP_CU_ID:
        eligible = isTop20AttractionInFaction(
          pilot,
          sectorId,
          faction,
          baseLifeCfg,
          adminConfig
        );
        break;
      case EVENT3_MO_MOI_ID:
        eligible = moKhaiThacLv > 0;
        break;
      case EVENT3_SU_CO_CONG_TRINH_ID:
        eligible = builtNotPaused.length > 0;
        weight *= Math.max(0, 1 - 0.33 * dichVuLv);
        break;
      case EVENT3_DOAN_THUONG_NHAN_ID:
      case EVENT3_PHI_CONG_TRE_ID:
      case EVENT3_BAT_GIAN_DIEP_ID:
        eligible = true;
        break;
      default:
        break;
    }

    if (!eligible || weight <= 0) continue;

    if (row.polarity === 'bad' && secBand.isDangerousOrWorse) {
      weight *= 2;
    }
    if (row.polarity === 'good' && happiness >= 70) {
      weight *= 2;
    }

    out.push({ row, weight });
  }

  return out;
}

export function getMedicineCostForPop(
  pop: number,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  const perCr = Math.max(1, sysCfg.medicinePeoplePerCr);
  return Math.max(0, Math.ceil(Math.max(0, pop) / perCr));
}

export function chooseBaseEventAutoOption(
  pilot: PilotAccount,
  sectorId: string,
  rowId: string,
  adminConfig?: Partial<AdminConfig> | null,
  meta?: { buildingId?: string }
): BaseEventCardChoiceId {
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  if (!life) {
    if (rowId === EVENT3_DICH_BENH_ID) return 'quarantine';
    if (rowId === EVENT3_SU_CO_CONG_TRINH_ID) return 'self_fix';
    if (rowId === EVENT3_DINH_CONG_ID) return 'refuse';
    return 'interrogate';
  }
  const fund = Math.max(0, Math.round(life.fund ?? 0));
  const { reserve } = getBaseMonthlyUpkeepReserve(life, baseLifeCfg, adminConfig);

  if (rowId === EVENT3_DICH_BENH_ID) {
    const cost = getMedicineCostForPop(life.pop, adminConfig);
    return fund - cost >= reserve ? 'buy_medicine' : 'quarantine';
  }
  if (rowId === EVENT3_SU_CO_CONG_TRINH_ID) {
    const bId = meta?.buildingId ?? (life.buildings ?? []).find((b) => b.level > 0)?.id ?? '';
    const lv = Math.max(1, getBuildingLevel(life, bId));
    const fixCost = Math.round(getCurrentLevelBuildingCost(bId, lv, baseLifeCfg) * 0.5);
    return fund - fixCost >= reserve ? 'rush_fix' : 'self_fix';
  }
  if (rowId === EVENT3_DINH_CONG_ID) {
    // Estimate extra monthly welfare cost at 200%
    const node = getMapNodeById(sectorId);
    const alloc = node
      ? computeBuildingJobAllocations(life, node.baseType, baseLifeCfg, {
          baseTypesCfg: adminConfig?.baseTypes,
          baseTypeVariant: node.baseTypeVariant,
        })
      : null;
    const unemployed = alloc?.unemployed ?? 0;
    const costPer1000 = baseLifeCfg.jobs?.welfare?.costPer1000PerMonth ?? 500;
    const estCost = Math.round((unemployed / 1000) * costPer1000 * 2);
    return fund - estCost >= reserve ? 'raise_welfare' : 'refuse';
  }
  // bat_gian_diep: Trao đổi when fund < 3 months upkeep, else Thẩm vấn
  return fund < reserve ? 'exchange' : 'interrogate';
}

function findNearestEnemySectorId(
  pilot: PilotAccount,
  fromSectorId: string,
  ownFaction: BaseFaction
): string | null {
  const opposing: BaseFaction = ownFaction === 'allied' ? 'hostile' : 'allied';
  const map = getActiveMap();
  const adj = new Map<string, string[]>();
  for (const lane of map.lanes) {
    if (!adj.has(lane.from)) adj.set(lane.from, []);
    if (!adj.has(lane.to)) adj.set(lane.to, []);
    adj.get(lane.from)!.push(lane.to);
    adj.get(lane.to)!.push(lane.from);
  }
  const dist = new Map<string, number>([[fromSectorId, 0]]);
  const queue: string[] = [fromSectorId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const d = dist.get(cur) ?? 0;
    for (const next of adj.get(cur) ?? []) {
      if (!dist.has(next)) {
        dist.set(next, d + 1);
        queue.push(next);
      }
    }
  }
  let bestId: string | null = null;
  let bestDist = Infinity;
  for (const node of getMapNodes()) {
    const fac = pilot.baseStates?.[node.id]?.faction ?? node.initialFaction;
    if (fac !== opposing) continue;
    const d = dist.get(node.id) ?? Infinity;
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

function makeBaseEventNewsEntry(
  sectorId: string,
  day: number,
  textVi: string,
  textEn: string,
  rowId: string
): WorldNewsEntry {
  return {
    day,
    kind: 'event3',
    sectorId,
    params: {
      rowId,
      textVi,
      textEn,
    },
  };
}

/**
 * B2: Resolves one of the 4 base event decision cards (`dich_benh`, `su_co_cong_trinh`, `dinh_cong`, `bat_gian_diep`).
 */
export function resolveBaseEventCard(
  pilot: PilotAccount,
  sectorId: string,
  rowId: string,
  choiceId: BaseEventCardChoiceId,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { buildingId?: string; autoResolved?: boolean }
): { ok: boolean; pilot: PilotAccount; news: WorldNewsEntry[]; costCr: number } {
  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  const node = getMapNodeById(sectorId);
  if (!bs || !life || !node) {
    return { ok: false, pilot, news: [], costCr: 0 };
  }
  const faction: BaseFaction = bs.faction ?? node.initialFaction;
  const baseName = node.name || sectorId;

  let cur = pilot;
  let nextLife: BaseLifeState = { ...life };
  const news: WorldNewsEntry[] = [];
  let costCr = 0;

  if (rowId === EVENT3_DICH_BENH_ID) {
    if (choiceId === 'buy_medicine') {
      const medCost = getMedicineCostForPop(life.pop, adminConfig);
      const fund = Math.max(0, Math.round(nextLife.fund ?? 0));
      if (fund < medCost) {
        return { ok: false, pilot, news: [], costCr: medCost };
      }
      costCr = medCost;
      nextLife = { ...nextLife, fund: fund - medCost };
      cur = updateBaseLife(cur, sectorId, nextLife);
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Dịch bệnh: đã mua thuốc (${medCost.toLocaleString('vi-VN')} CR), dập dịch ngay.`,
          `[${baseName}] Epidemic: bought medicine (${medCost.toLocaleString('en-US')} CR), resolved immediately.`,
          rowId
        )
      );
    } else if (choiceId === 'quarantine') {
      const endDay = safeDay + dpm;
      const up = upsertEventInstance(cur, {
        rowId,
        layer: 'base',
        faction: faction === 'hostile' ? 'hostile' : 'allied',
        sectorId,
        startDay: safeDay,
        durationDays: dpm,
        choice: 'quarantine',
      });
      cur = up.pilot;
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Dịch bệnh: chọn Cách ly (hấp dẫn -50% đến ${formatEventEndDate(endDay, adminConfig?.worldTime, 'vi')}).`,
          `[${baseName}] Epidemic: Quarantine chosen (attraction -50% until ${formatEventEndDate(endDay, adminConfig?.worldTime, 'en')}).`,
          rowId
        )
      );
    } else {
      const endDay = safeDay + dpm;
      const up = upsertEventInstance(cur, {
        rowId,
        layer: 'base',
        faction: faction === 'hostile' ? 'hostile' : 'allied',
        sectorId,
        startDay: safeDay,
        durationDays: dpm,
        choice: 'ignore',
      });
      cur = up.pilot;
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Dịch bệnh: Bỏ mặc (tỷ lệ tử vong +30% đến ${formatEventEndDate(endDay, adminConfig?.worldTime, 'vi')}).`,
          `[${baseName}] Epidemic: Ignored (death rate +30% until ${formatEventEndDate(endDay, adminConfig?.worldTime, 'en')}).`,
          rowId
        )
      );
    }
  } else if (rowId === EVENT3_SU_CO_CONG_TRINH_ID) {
    const bId =
      opts?.buildingId ??
      (life.buildings ?? []).find((b) => b.level > 0)?.id ??
      '';
    const bLv = Math.max(1, getBuildingLevel(life, bId));
    const bDef = getBuildingCatalog(baseLifeCfg).find((d) => d.id === bId);
    const bNameVi = bDef?.nameVi ?? (bId || 'Công trình');
    const bNameEn = bDef?.nameEn ?? (bId || 'Building');

    if (choiceId === 'rush_fix') {
      const fixCost = Math.round(
        getCurrentLevelBuildingCost(bId, bLv, baseLifeCfg) * 0.5
      );
      const fund = Math.max(0, Math.round(nextLife.fund ?? 0));
      if (fund < fixCost) {
        return { ok: false, pilot, news: [], costCr: fixCost };
      }
      costCr = fixCost;
      nextLife = { ...nextLife, fund: fund - fixCost };
      cur = updateBaseLife(cur, sectorId, nextLife);
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Sự cố ${bNameVi}: sửa gấp (${fixCost.toLocaleString('vi-VN')} CR), hoạt động bình thường.`,
          `[${baseName}] ${bNameEn} incident: rush repaired (${fixCost.toLocaleString('en-US')} CR).`,
          rowId
        )
      );
    } else {
      const pauseDays = 10;
      const pauseUntil = safeDay + pauseDays;
      nextLife = {
        ...nextLife,
        buildingPausedUntil: {
          ...(nextLife.buildingPausedUntil ?? {}),
          ...(bId ? { [bId]: pauseUntil } : {}),
        },
      };
      cur = updateBaseLife(cur, sectorId, nextLife);
      const up = upsertEventInstance(cur, {
        rowId,
        layer: 'base',
        faction: faction === 'hostile' ? 'hostile' : 'allied',
        sectorId,
        startDay: safeDay,
        durationDays: pauseDays,
        choice: 'self_fix',
        targetBuildingId: bId || undefined,
      });
      cur = up.pilot;
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Sự cố ${bNameVi}: để tự sửa, tạm dừng ${pauseDays} ngày (đến ${formatEventEndDate(pauseUntil, adminConfig?.worldTime, 'vi')}).`,
          `[${baseName}] ${bNameEn} incident: self-repair, paused ${pauseDays} days (until ${formatEventEndDate(pauseUntil, adminConfig?.worldTime, 'en')}).`,
          rowId
        )
      );
    }
  } else if (rowId === EVENT3_DINH_CONG_ID) {
    if (choiceId === 'raise_welfare') {
      const durDays = 3 * dpm;
      const endDay = safeDay + durDays;
      nextLife = {
        ...nextLife,
        welfareOverridePct: 200,
        welfareOverrideUntil: endDay,
      };
      cur = updateBaseLife(cur, sectorId, nextLife);
      const up = upsertEventInstance(cur, {
        rowId,
        layer: 'base',
        faction: faction === 'hostile' ? 'hostile' : 'allied',
        sectorId,
        startDay: safeDay,
        durationDays: durDays,
        choice: 'raise_welfare',
      });
      cur = up.pilot;
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Đình công: tăng phúc lợi 200% trong 3 tháng (đến ${formatEventEndDate(endDay, adminConfig?.worldTime, 'vi')}), chấm dứt đình công.`,
          `[${baseName}] Strike: raised welfare to 200% for 3 months (until ${formatEventEndDate(endDay, adminConfig?.worldTime, 'en')}), strike ended.`,
          rowId
        )
      );
    } else {
      const durDays = 15;
      const up = upsertEventInstance(cur, {
        rowId,
        layer: 'base',
        faction: faction === 'hostile' ? 'hostile' : 'allied',
        sectorId,
        startDay: safeDay,
        durationDays: durDays,
        choice: 'refuse',
      });
      cur = up.pilot;
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Đình công: từ chối yêu sách (sản lượng công trình -30% trong 15 ngày, trung thành -5).`,
          `[${baseName}] Strike: refused demands (building output -30% for 15 days, loyalty -5).`,
          rowId
        )
      );
    }
  } else if (rowId === EVENT3_BAT_GIAN_DIEP_ID) {
    const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
    if (choiceId === 'interrogate') {
      const nearestEnemyId = findNearestEnemySectorId(cur, sectorId, faction);
      if (nearestEnemyId && faction === 'allied') {
        const enemyBs = cur.baseStates?.[nearestEnemyId];
        if (enemyBs?.life) {
          const intelEnd = safeDay + Math.max(1, sysCfg.spyInterrogateDays || dpm);
          cur = updateBaseLife(cur, nearestEnemyId, {
            ...enemyBs.life,
            intelUntil: Math.max(enemyBs.life.intelUntil ?? 0, intelEnd),
          });
        }
      }
      const targetName = nearestEnemyId
        ? getMapNodeById(nearestEnemyId)?.name ?? nearestEnemyId
        : '';
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Bắt gián điệp: thẩm vấn thành công, mở tình báo cấp 3${targetName ? ` tại ${targetName}` : ''} trong 1 tháng.`,
          `[${baseName}] Spy caught: interrogated, granted level 3 intel${targetName ? ` on ${targetName}` : ''} for 1 month.`,
          rowId
        )
      );
    } else {
      const rewardCr = Math.max(0, Math.round(sysCfg.spyExchangeCr || 20000));
      nextLife = {
        ...nextLife,
        fund: Math.max(0, Math.round((nextLife.fund ?? 0) + rewardCr)),
      };
      cur = updateBaseLife(cur, sectorId, nextLife);
      news.push(
        makeBaseEventNewsEntry(
          sectorId,
          safeDay,
          `[${baseName}] Bắt gián điệp: trao đổi thu về +${rewardCr.toLocaleString('vi-VN')} CR cho quỹ căn cứ.`,
          `[${baseName}] Spy caught: exchanged for +${rewardCr.toLocaleString('en-US')} CR to base fund.`,
          rowId
        )
      );
    }
  }

  cur = appendWorldNewsCapped(cur, news, baseLifeCfg.newsSize);
  cur = refreshBaseEffects(cur, adminConfig);
  return { ok: true, pilot: cur, news, costCr };
}

function updateBaseLife(
  pilot: PilotAccount,
  sectorId: string,
  nextLife: BaseLifeState
): PilotAccount {
  const prevBs = pilot.baseStates?.[sectorId];
  if (!prevBs) return pilot;
  return {
    ...pilot,
    baseStates: {
      ...pilot.baseStates,
      [sectorId]: {
        ...prevBs,
        life: nextLife,
      },
    },
  };
}

/**
 * B1: Rolls a single monthly random/card base event for `sectorId`.
 */
export function rollBaseEventForSector(
  pilot: PilotAccount,
  sectorId: string,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random,
  opts?: { forceTrigger?: boolean }
): {
  triggered: boolean;
  rowId?: string;
  pilot: PilotAccount;
  news: WorldNewsEntry[];
} {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled) return { triggered: false, pilot, news: [] };

  const node = getMapNodeById(sectorId);
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  if (!node || !bs || !life) return { triggered: false, pilot, news: [] };
  const faction: BaseFaction = bs.faction ?? node.initialFaction;
  if (faction !== 'allied' && faction !== 'hostile') {
    return { triggered: false, pilot, news: [] };
  }

  const chancePct = Math.max(0, sysCfg.baseEventChancePct);
  if (!opts?.forceTrigger && rng() * 100 >= chancePct) {
    return { triggered: false, pilot, news: [] };
  }

  const candidates = getEligibleBaseEventWeights(
    pilot,
    sectorId,
    worldDay,
    adminConfig
  );
  if (candidates.length === 0) {
    return { triggered: false, pilot, news: [] };
  }

  const totalWeight = candidates.reduce((s, c) => s + c.weight, 0);
  if (totalWeight <= 0) return { triggered: false, pilot, news: [] };

  let roll = rng() * totalWeight;
  let picked = candidates[candidates.length - 1].row;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll < 0) {
      picked = c.row;
      break;
    }
  }

  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  const trigger = getEventTrigger(picked);

  let cur = pilot;
  const news: WorldNewsEntry[] = [];

  if (trigger === 'card') {
    let targetBuildingId: string | undefined;
    if (picked.id === EVENT3_SU_CO_CONG_TRINH_ID) {
      const built = (life.buildings ?? []).filter(
        (b) => b.level > 0 && !isBuildingPaused(life, b.id, safeDay)
      );
      if (built.length > 0) {
        const idx = Math.floor(rng() * built.length) % built.length;
        targetBuildingId = built[idx].id;
      }
    }

    if (faction === 'hostile') {
      // Enemy base resolves immediately via government rule
      const autoChoice = chooseBaseEventAutoOption(
        cur,
        sectorId,
        picked.id,
        adminConfig,
        { buildingId: targetBuildingId }
      );
      const res = resolveBaseEventCard(
        cur,
        sectorId,
        picked.id,
        autoChoice,
        safeDay,
        adminConfig,
        { buildingId: targetBuildingId, autoResolved: true }
      );
      return {
        triggered: true,
        rowId: picked.id,
        pilot: res.pilot,
        news: res.news,
      };
    }

    // Allied base: send inbox card (deadline 30 days)
    const deadlineDays = Math.max(
      1,
      sysCfg.baseEventCardDeadlineDays ||
        nationCfg.inbox.deadlineDaysByKind.base_event ||
        30
    );
    let costCr = 0;
    if (picked.id === EVENT3_DICH_BENH_ID) {
      costCr = getMedicineCostForPop(life.pop, adminConfig);
    } else if (picked.id === EVENT3_SU_CO_CONG_TRINH_ID && targetBuildingId) {
      const lv = Math.max(1, getBuildingLevel(life, targetBuildingId));
      costCr = Math.round(
        getCurrentLevelBuildingCost(targetBuildingId, lv, baseLifeCfg) * 0.5
      );
    }

    const created = createInboxItem(
      cur,
      {
        kind: 'base_event',
        action: 'council_policy',
        risk: 'safe',
        sectorId,
        amount: costCr,
        createdDay: safeDay,
        deadlineDay: safeDay + deadlineDays,
        councilPick: 'approve',
        payload: {
          rowId: picked.id,
          sectorId,
          ...(targetBuildingId ? { buildingId: targetBuildingId } : {}),
          costCr,
        },
      },
      adminConfig?.nation
    );
    cur = created.pilot;
    news.push(
      makeBaseEventNewsEntry(
        sectorId,
        safeDay,
        `[${node.name || sectorId}] Sự kiện "${picked.nameVi}" cần quyết định trong Hộp thư.`,
        `[${node.name || sectorId}] Event "${picked.nameEn}" awaits decision in Inbox.`,
        picked.id
      )
    );
    cur = appendWorldNewsCapped(cur, news, baseLifeCfg.newsSize);
    return { triggered: true, rowId: picked.id, pilot: cur, news };
  }

  // Non-card random base event: activate immediately
  const durationDays =
    picked.durationDays && picked.durationDays > 0
      ? Math.floor(picked.durationDays)
      : Math.max(1, Math.round((picked.durationMonths ?? 1) * dpm));
  const up = upsertEventInstance(cur, {
    rowId: picked.id,
    layer: 'base',
    faction,
    sectorId,
    startDay: safeDay,
    durationDays,
  });
  cur = up.pilot;
  // FX-CV-FREE-ALL C5: apply one-time 'idleFreelancers' event effect (e.g. phi_cong_tre)
  if (Array.isArray(picked.baseEffects)) {
    for (const eff of picked.baseEffects) {
      if (eff && eff.key === 'idleFreelancers' && eff.value > 0) {
        cur = addIdleFreelancersToBase(cur, sectorId, eff.value);
      }
    }
  }
  const endDateVi = formatEventEndDate(up.instance.endDay, adminConfig?.worldTime, 'vi');
  const endDateEn = formatEventEndDate(up.instance.endDay, adminConfig?.worldTime, 'en');
  news.push(
    makeBaseEventNewsEntry(
      sectorId,
      safeDay,
      `[${node.name || sectorId}] ${picked.nameVi} bắt đầu · đến ${endDateVi}.`,
      `[${node.name || sectorId}] ${picked.nameEn} started · until ${endDateEn}.`,
      picked.id
    )
  );
  cur = appendWorldNewsCapped(cur, news, baseLifeCfg.newsSize);
  cur = refreshBaseEffects(cur, adminConfig);
  return { triggered: true, rowId: picked.id, pilot: cur, news };
}

// ---- Inbox handler for 'base_event' ----

function mapInboxChoiceToCardOption(
  rowId: string,
  choice: 'approve' | 'partial' | 'reject' | 'commander_wallet'
): BaseEventCardChoiceId {
  if (rowId === EVENT3_DICH_BENH_ID) {
    if (choice === 'approve' || choice === 'commander_wallet') return 'buy_medicine';
    if (choice === 'partial') return 'quarantine';
    return 'ignore';
  }
  if (rowId === EVENT3_SU_CO_CONG_TRINH_ID) {
    return choice === 'approve' || choice === 'commander_wallet' ? 'rush_fix' : 'self_fix';
  }
  if (rowId === EVENT3_DINH_CONG_ID) {
    return choice === 'approve' || choice === 'commander_wallet' ? 'raise_welfare' : 'refuse';
  }
  return choice === 'approve' || choice === 'commander_wallet' ? 'interrogate' : 'exchange';
}

function applyBaseEventInboxHandler(
  ctx: InboxKindApplyContext
): InboxKindApplyResult {
  const { pilot, item, choice, resolvedBy, day, nationCfg, baseLifeCfg } = ctx;
  const rowId = String(item.payload?.rowId ?? '');
  const sectorId = String(item.payload?.sectorId ?? item.sectorId ?? '');
  const buildingId =
    typeof item.payload?.buildingId === 'string'
      ? item.payload.buildingId
      : undefined;
  const mergedAdmin: Partial<AdminConfig> = {
    nation: nationCfg,
    baseLife: baseLifeCfg,
  };

  if (!rowId || !sectorId) {
    return { ok: true, pilot, status: 'expired' };
  }

  const isAuto = resolvedBy === 'council' || resolvedBy === 'system';
  const optionId: BaseEventCardChoiceId = isAuto
    ? chooseBaseEventAutoOption(pilot, sectorId, rowId, mergedAdmin, {
        buildingId,
      })
    : mapInboxChoiceToCardOption(rowId, choice);

  const resolveWith = (p: PilotAccount) =>
    resolveBaseEventCard(p, sectorId, rowId, optionId, day, mergedAdmin, {
      buildingId,
      autoResolved: isAuto,
    });
  // The card always pays from the base. Another payer first hands that base the money.
  const payer = !isAuto && choice !== 'reject' ? ctx.payer : undefined;
  let payingPilot = pilot;
  if (payer) {
    const life = pilot.baseStates[sectorId]?.life;
    const cost = life
      ? resolveWith(updateBaseLife(pilot, sectorId, { ...life, fund: Number.MAX_SAFE_INTEGER })).costCr
      : 0;
    if (life && cost > 0) {
      const purse = Math.round((payer === 'nation' ? pilot.nationFund : pilot.credits) ?? 0);
      if (purse < cost) return { ok: false, reason: 'no_money', pilot };
      payingPilot = {
        ...updateBaseLife(pilot, sectorId, { ...life, fund: Math.round(life.fund) + cost }),
        ...(payer === 'nation'
          ? {
              nationFund: purse - cost,
              nationLedger: appendNationLedger(
                pilot.nationLedger,
                [{ day, kind: 'subsidy_inbox', amount: -cost, sectorId }],
                nationCfg.ledgerSize
              ),
            }
          : { credits: purse - cost }),
      };
    }
  }

  const res = resolveWith(payingPilot);
  if (!res.ok) {
    if (isAuto) {
      const fallback = chooseBaseEventAutoOption(
        pilot,
        sectorId,
        rowId,
        mergedAdmin,
        { buildingId }
      );
      const retry = resolveBaseEventCard(
        pilot,
        sectorId,
        rowId,
        fallback,
        day,
        mergedAdmin,
        { buildingId, autoResolved: true }
      );
      return {
        ok: true,
        pilot: retry.pilot,
        status: 'auto',
      };
    }
    return { ok: false, reason: 'no_money', pilot };
  }
  return {
    ok: true,
    pilot: res.pilot,
    status: isAuto ? 'auto' : choice === 'reject' ? 'rejected' : 'approved',
    ...(res.costCr > 0 ? { paidAmount: res.costCr } : {}),
  };
}

registerInboxKindHandler('base_event', applyBaseEventInboxHandler);

// ---- B3: Paid base events + Quỹ tổ chức sự kiện + Tháng mua sắm ----

export function getBaseEventCooldownKey(sectorId: string, rowId: string): string {
  return `base:${sectorId}:${rowId}`;
}

export function getBaseEventCooldownLeftDays(
  pilot: PilotAccount,
  sectorId: string,
  rowId: string,
  worldDay: number,
  cooldownMonths: number,
  dpm: number
): number {
  if (cooldownMonths <= 0) return 0;
  const lastDay = pilot.eventCooldowns?.[getBaseEventCooldownKey(sectorId, rowId)];
  if (typeof lastDay !== 'number' || !Number.isFinite(lastDay)) return 0;
  const readyDay = lastDay + Math.max(1, Math.round(cooldownMonths * dpm));
  return Math.max(0, readyDay - Math.floor(worldDay));
}

export function getShoppingFundRequiredForScale(
  scaleId: string,
  adminConfig?: Partial<AdminConfig> | null
): number {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (scaleId === 'huge') return sysCfg.shoppingMonthFundMinHuge;
  if (scaleId === 'big') return sysCfg.shoppingMonthFundMinBig;
  return sysCfg.shoppingMonthFundMinNormal;
}

/**
 * Lists stationed fleets at `sectorId` for `faction` that can be extended by `thang_tri_an`.
 */
export function getExtendableStationedFleetsAtBase(
  pilot: PilotAccount,
  sectorId: string,
  faction: 'allied' | 'hostile'
): { fleet: Fleet; isEliteVss: boolean; extendCostCr: number }[] {
  const list =
    faction === 'allied'
      ? pilot.fleets?.ally ?? []
      : pilot.fleets?.enemy ?? [];
  const out: { fleet: Fleet; isEliteVss: boolean; extendCostCr: number }[] = [];
  for (const f of list) {
    if (!f || f.locationId !== sectorId) continue;
    if (f.status !== 'at_base' && f.status !== 'capital') continue;
    const isEliteVss = f.kind === 'commander';
    out.push({
      fleet: f,
      isEliteVss,
      extendCostCr: isEliteVss ? 30000 : 10000,
    });
  }
  return out;
}

/**
 * Quotes fee, scaled effects, and eligibility for starting a paid base event.
 */
export function quotePaidBaseEvent(
  pilot: PilotAccount,
  sectorId: string,
  rowId: string,
  scaleId: string = 'normal',
  worldDay: number = pilot.worldClock?.worldDay ?? 0,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { extendFleetIds?: string[] }
): PaidBaseEventQuote {
  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  const scales = sanitizeEventScales(adminConfig?.eventScales);
  const scale = resolveEventScale(scaleId, scales);
  const catalog = getEventsCatalog(adminConfig);
  const row = catalog.find((e) => e.id === rowId);
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  const fundBefore = Math.max(0, Math.round(life?.fund ?? 0));
  const eventFundBefore = Math.round(life?.eventFund ?? 0);

  const emptyFail = (reason: PaidBaseEventReason): PaidBaseEventQuote => ({
    ok: false,
    reason,
    rowId,
    scaleId: scale.id,
    feeCr: 0,
    baseFeeCr: 0,
    isRepeatDoubled: false,
    fundBefore,
    fundAfter: fundBefore,
    eventFundBefore,
    cooldownLeftDays: 0,
    scaledEffects: [],
    durationDays: dpm,
    extendedNormalCount: 0,
    extendedEliteCount: 0,
  });

  if (!sysCfg.enabled) return emptyFail('disabled');
  if (!row || !row.enabled || getEventLayer(row) !== 'base' || getEventTrigger(row) !== 'paid') {
    return emptyFail('not_found');
  }
  const node = getMapNodeById(sectorId);
  const resolvedFaction = bs?.faction ?? node?.initialFaction;
  if (!bs || !life || (resolvedFaction !== 'allied' && resolvedFaction !== 'hostile')) {
    return emptyFail('wrong_faction');
  }

  const durationDays =
    row.durationDays && row.durationDays > 0
      ? Math.floor(row.durationDays)
      : Math.max(1, Math.round((row.durationMonths ?? 1) * dpm));
  const scaledEffects = scaleEventEffects(row.baseEffects ?? [], scale);

  // Check required building (e.g. hoi_cho_gear needs xuong_che_tao)
  if (row.needsBuildingId) {
    const lv = getBuildingLevel(life, row.needsBuildingId);
    if (lv <= 0 || isBuildingPaused(life, row.needsBuildingId, safeDay)) {
      return {
        ...emptyFail('needs_building'),
        needsBuildingId: row.needsBuildingId,
        scaledEffects,
        durationDays,
      };
    }
  }

  // Check cooldown
  const cooldownMonths = row.cooldownMonths ?? 0;
  const cooldownLeftDays = getBaseEventCooldownLeftDays(
    pilot,
    sectorId,
    rowId,
    safeDay,
    cooldownMonths,
    dpm
  );

  // Check repeat penalty within 90 days (hoi_cho_gear, tuyen_quan)
  const repeatPenaltyDays = row.repeatPenaltyDays ?? 0;
  const lastStartedDay = pilot.eventCooldowns?.[getBaseEventCooldownKey(sectorId, rowId)];
  const isRepeatDoubled =
    repeatPenaltyDays > 0 &&
    typeof lastStartedDay === 'number' &&
    Number.isFinite(lastStartedDay) &&
    safeDay - lastStartedDay < repeatPenaltyDays;

  // Compute base fee
  let baseFeeCr = Math.max(0, Math.round(row.feeCr ?? 0));
  let extendedNormalCount = 0;
  let extendedEliteCount = 0;

  if (rowId === EVENT3_TO_CHUC_LE_HOI_ID) {
    const peoplePerCr = Math.max(
      1,
      row.peoplePerCr ?? sysCfg.festivalPeoplePerCr ?? 100
    );
    baseFeeCr = Math.max(0, Math.ceil(Math.max(0, life.pop) / peoplePerCr));
  } else if (rowId === EVENT3_THANG_TRI_AN_ID) {
    const extendable = getExtendableStationedFleetsAtBase(
      pilot,
      sectorId,
      resolvedFaction
    );
    const tickedSet = new Set(opts?.extendFleetIds ?? []);
    for (const entry of extendable) {
      if (!tickedSet.has(entry.fleet.id)) continue;
      if (entry.isEliteVss) {
        extendedEliteCount += 1;
        baseFeeCr += 30000;
      } else {
        extendedNormalCount += 1;
        baseFeeCr += 10000;
      }
    }
  }

  if (isRepeatDoubled) {
    baseFeeCr *= 2;
  }

  const feeCr = Math.max(0, Math.round(baseFeeCr * scale.feeMult));
  const fundAfter = fundBefore - feeCr;

  let eventFundRequired: number | undefined;
  if (rowId === EVENT3_THANG_MUA_SAM_ID) {
    eventFundRequired = getShoppingFundRequiredForScale(scale.id, adminConfig);
  }

  if (cooldownLeftDays > 0) {
    return {
      ok: false,
      reason: 'cooldown',
      rowId,
      scaleId: scale.id,
      feeCr,
      baseFeeCr,
      isRepeatDoubled,
      fundBefore,
      fundAfter,
      eventFundBefore,
      eventFundRequired,
      cooldownLeftDays,
      scaledEffects,
      durationDays,
      extendedNormalCount,
      extendedEliteCount,
    };
  }

  if (fundBefore < feeCr) {
    return {
      ok: false,
      reason: 'not_enough_cr',
      rowId,
      scaleId: scale.id,
      feeCr,
      baseFeeCr,
      isRepeatDoubled,
      fundBefore,
      fundAfter,
      eventFundBefore,
      eventFundRequired,
      cooldownLeftDays: 0,
      scaledEffects,
      durationDays,
      extendedNormalCount,
      extendedEliteCount,
    };
  }

  if (eventFundRequired !== undefined && eventFundBefore < eventFundRequired) {
    return {
      ok: false,
      reason: 'needs_event_fund',
      rowId,
      scaleId: scale.id,
      feeCr,
      baseFeeCr,
      isRepeatDoubled,
      fundBefore,
      fundAfter,
      eventFundBefore,
      eventFundRequired,
      cooldownLeftDays: 0,
      scaledEffects,
      durationDays,
      extendedNormalCount,
      extendedEliteCount,
    };
  }

  return {
    ok: true,
    rowId,
    scaleId: scale.id,
    feeCr,
    baseFeeCr,
    isRepeatDoubled,
    fundBefore,
    fundAfter,
    eventFundBefore,
    eventFundRequired,
    cooldownLeftDays: 0,
    scaledEffects,
    durationDays,
    extendedNormalCount,
    extendedEliteCount,
  };
}

/**
 * Starts a paid base event (for chỉ huy at allied bases, or base government for either faction).
 */
export function startPaidBaseEvent(
  pilot: PilotAccount,
  sectorId: string,
  rowId: string,
  scaleId: string = 'normal',
  worldDay: number = pilot.worldClock?.worldDay ?? 0,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { extendFleetIds?: string[]; initiatedBy?: 'commander' | 'gov' }
): StartPaidBaseEventResult {
  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const scales = sanitizeEventScales(adminConfig?.eventScales);
  const scale = resolveEventScale(scaleId, scales);
  const bs = pilot.baseStates?.[sectorId];
  const node = getMapNodeById(sectorId);
  const resolvedFaction = bs?.faction ?? node?.initialFaction;

  if (opts?.initiatedBy === 'commander' && resolvedFaction !== 'allied') {
    return { ok: false, reason: 'wrong_faction', feeCr: 0, pilot, news: [] };
  }

  const quote = quotePaidBaseEvent(
    pilot,
    sectorId,
    rowId,
    scale.id,
    safeDay,
    adminConfig,
    opts
  );
  if (!quote.ok) {
    return {
      ok: false,
      reason: quote.reason,
      feeCr: quote.feeCr,
      cooldownLeftDays: quote.cooldownLeftDays,
      eventFundRequired: quote.eventFundRequired,
      needsBuildingId: quote.needsBuildingId,
      pilot,
      news: [],
    };
  }

  const life = bs!.life!;
  const faction = resolvedFaction as 'allied' | 'hostile';
  const catalog = getEventsCatalog(adminConfig);
  const row = catalog.find((e) => e.id === rowId)!;

  // Deduct opening fee from base fund
  let cur = updateBaseLife(pilot, sectorId, {
    ...life,
    fund: Math.max(0, Math.round((life.fund ?? 0) - quote.feeCr)),
    ...(rowId === EVENT3_THANG_MUA_SAM_ID ? { shoppingDiscountUsedCr: 0 } : {}),
  });

  // For thang_tri_an: extend ticked stationed fleets by securityMonthExtendDays (default 30, never scaled!)
  const extendedIds: string[] = [];
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (rowId === EVENT3_THANG_TRI_AN_ID && opts?.extendFleetIds && opts.extendFleetIds.length > 0) {
    const extendDays = Math.max(1, Math.round(sysCfg.securityMonthExtendDays || 30));
    const tickedSet = new Set(opts.extendFleetIds);
    const listKey = faction === 'allied' ? 'ally' : 'enemy';
    const fleetsList = cur.fleets?.[listKey] ?? [];
    let fleetChanged = false;
    const nextFleetsList = fleetsList.map((f) => {
      if (
        !tickedSet.has(f.id) ||
        f.locationId !== sectorId ||
        (f.status !== 'at_base' && f.status !== 'capital')
      ) {
        return f;
      }
      fleetChanged = true;
      extendedIds.push(f.id);
      const baseUntil = Math.max(
        safeDay,
        f.stationedExtendUntil ?? safeDay
      );
      return {
        ...f,
        stationedExtendUntil: baseUntil + extendDays,
      };
    });
    if (fleetChanged && cur.fleets) {
      cur = {
        ...cur,
        fleets: {
          ...cur.fleets,
          [listKey]: nextFleetsList,
        },
      };
    }
  }

  // Upsert instance
  const up = upsertEventInstance(cur, {
    rowId,
    layer: 'base',
    faction,
    sectorId,
    startDay: safeDay,
    durationDays: quote.durationDays,
    scale: scale.id,
    extendedFleetIds: extendedIds.length > 0 ? extendedIds : undefined,
  });
  cur = {
    ...up.pilot,
    eventCooldowns: {
      ...(up.pilot.eventCooldowns ?? {}),
      [getBaseEventCooldownKey(sectorId, rowId)]: safeDay,
    },
  };

  const baseName = node?.name ?? sectorId;
  const endVi = formatEventEndDate(up.instance.endDay, adminConfig?.worldTime, 'vi');
  const endEn = formatEventEndDate(up.instance.endDay, adminConfig?.worldTime, 'en');
  const news: WorldNewsEntry[] = [
    makeBaseEventNewsEntry(
      sectorId,
      safeDay,
      `[${baseName}] ${row.nameVi} (${scale.nameVi}) bắt đầu · đến ${endVi}.`,
      `[${baseName}] ${row.nameEn} (${scale.nameEn}) started · until ${endEn}.`,
      rowId
    ),
  ];
  cur = appendWorldNewsCapped(cur, news, baseLifeCfg.newsSize);
  cur = refreshBaseEffects(cur, adminConfig);

  return {
    ok: true,
    feeCr: quote.feeCr,
    instance: up.instance,
    pilot: cur,
    news,
  };
}

/**
 * Chỉ huy deposits personal CR into a base's Quỹ tổ chức sự kiện (`life.eventFund`).
 */
export function depositToBaseEventFund(
  pilot: PilotAccount,
  sectorId: string,
  amountCr: number
): { ok: boolean; reason?: 'invalid_amount' | 'wrong_faction' | 'not_enough_cr'; pilot: PilotAccount } {
  const amt = Math.floor(amountCr);
  if (!Number.isFinite(amt) || amt <= 0) {
    return { ok: false, reason: 'invalid_amount', pilot };
  }
  const bs = pilot.baseStates?.[sectorId];
  const faction = bs?.faction ?? getMapNodeById(sectorId)?.initialFaction;
  if (!bs?.life || faction !== 'allied') {
    return { ok: false, reason: 'wrong_faction', pilot };
  }
  if ((pilot.credits ?? 0) < amt) {
    return { ok: false, reason: 'not_enough_cr', pilot };
  }
  const nextLife: BaseLifeState = {
    ...bs.life,
    eventFund: Math.round((bs.life.eventFund ?? 0) + amt),
  };
  return {
    ok: true,
    pilot: {
      ...updateBaseLife(pilot, sectorId, nextLife),
      credits: Math.max(0, Math.round((pilot.credits ?? 0) - amt)),
    },
  };
}

/**
 * Transfers base government fund (`life.fund`) into the base's Quỹ tổ chức sự kiện (`life.eventFund`).
 */
export function transferBaseFundToEventFund(
  pilot: PilotAccount,
  sectorId: string,
  amountCr: number
): { ok: boolean; reason?: 'invalid_amount' | 'wrong_faction' | 'not_enough_cr'; pilot: PilotAccount } {
  const amt = Math.floor(amountCr);
  if (!Number.isFinite(amt) || amt <= 0) {
    return { ok: false, reason: 'invalid_amount', pilot };
  }
  const bs = pilot.baseStates?.[sectorId];
  const faction = bs?.faction ?? getMapNodeById(sectorId)?.initialFaction;
  if (!bs?.life || (faction !== 'allied' && faction !== 'hostile')) {
    return { ok: false, reason: 'wrong_faction', pilot };
  }
  const fund = Math.max(0, Math.round(bs.life.fund ?? 0));
  if (fund < amt) {
    return { ok: false, reason: 'not_enough_cr', pilot };
  }
  const nextLife: BaseLifeState = {
    ...bs.life,
    fund: fund - amt,
    eventFund: Math.round((bs.life.eventFund ?? 0) + amt),
  };
  return {
    ok: true,
    pilot: updateBaseLife(pilot, sectorId, nextLife),
  };
}

export type ShoppingBuyerKind =
  | 'chi_huy'
  | 'commander_shop'
  | 'base'
  | 'nation'
  | 'fleet';

function findCapitalSectorIdForFaction(
  pilot: PilotAccount,
  faction: 'allied' | 'hostile'
): string | null {
  for (const node of getMapNodes()) {
    if (node.baseType !== 'capital') continue;
    const fac = pilot.baseStates?.[node.id]?.faction ?? node.initialFaction;
    if (fac === faction) return node.id;
  }
  return null;
}

/**
 * Returns active Tháng mua sắm discount % (0..90) at `sellerSectorId` for `buyerKind`.
 * - Discount ONLY applies to buyers that are NOT that base government
 *   (when buyerKind === 'base' and buyerSectorId === sellerSectorId -> 0%).
 * - For `commander_shop` (chỉ huy personal shop), applies ONLY when `thang_mua_sam` is active at the allied capital!
 */
export function getShoppingMonthDiscountPct(
  pilot: PilotAccount,
  sellerSectorId: string | undefined,
  buyerKind: ShoppingBuyerKind,
  worldDay: number = pilot.worldClock?.worldDay ?? 0,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { buyerSectorId?: string }
): { eligible: boolean; discountPct: number; sellerSectorId?: string } {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled) return { eligible: false, discountPct: 0 };

  const targetSectorId =
    buyerKind === 'commander_shop'
      ? findCapitalSectorIdForFaction(pilot, 'allied') ?? undefined
      : sellerSectorId;
  if (!targetSectorId) return { eligible: false, discountPct: 0 };

  // Base government buying from itself NEVER gets its own shopping month discount
  if (
    buyerKind === 'base' &&
    opts?.buyerSectorId &&
    opts.buyerSectorId === targetSectorId
  ) {
    return { eligible: false, discountPct: 0, sellerSectorId: targetSectorId };
  }

  const safeDay = Math.max(0, Math.floor(worldDay));
  const catalog = getEventsCatalog(adminConfig);
  const row = catalog.find((e) => e.id === EVENT3_THANG_MUA_SAM_ID);
  if (row && !row.enabled) {
    return { eligible: false, discountPct: 0, sellerSectorId: targetSectorId };
  }

  const inst = (pilot.eventInstances ?? []).find(
    (i) =>
      i.rowId === EVENT3_THANG_MUA_SAM_ID &&
      i.sectorId === targetSectorId &&
      safeDay >= i.startDay &&
      safeDay < i.endDay
  );
  if (!inst) {
    return { eligible: false, discountPct: 0, sellerSectorId: targetSectorId };
  }

  const scales = sanitizeEventScales(adminConfig?.eventScales);
  const scale = resolveEventScale(inst.scale, scales);
  const scaled = scaleEventEffects(row?.baseEffects ?? [{ key: 'buyPrice', value: -30 }], scale);
  const buyPriceEff = scaled.find((e) => e.key === 'buyPrice');
  const rawPct = buyPriceEff ? Math.abs(Math.min(0, buyPriceEff.value)) : 30 * scale.effectMult;
  const discountPct = Math.max(0, Math.min(90, Math.round(rawPct)));
  if (discountPct <= 0) {
    return { eligible: false, discountPct: 0, sellerSectorId: targetSectorId };
  }
  return { eligible: true, discountPct, sellerSectorId: targetSectorId };
}

/**
 * Applies Tháng mua sắm discount to a purchase, deducting the subsidy from the seller base's
 * `life.eventFund` (which MAY go negative), tracking `shoppingDiscountUsedCr`, and appending
 * a `'khuyen_mai'` ledger entry.
 */
export function applyShoppingMonthDiscount(
  pilot: PilotAccount,
  sellerSectorId: string | undefined,
  buyerKind: ShoppingBuyerKind,
  rawPriceCr: number,
  worldDay: number = pilot.worldClock?.worldDay ?? 0,
  adminConfig?: Partial<AdminConfig> | null,
  opts?: { buyerSectorId?: string }
): ShoppingMonthDiscountResult {
  const safeRaw = Math.max(0, Math.round(rawPriceCr));
  if (safeRaw <= 0) {
    return { eligible: false, discountPct: 0, discountCr: 0, finalPriceCr: 0, pilot };
  }

  const check = getShoppingMonthDiscountPct(
    pilot,
    sellerSectorId,
    buyerKind,
    worldDay,
    adminConfig,
    opts
  );
  if (!check.eligible || !check.sellerSectorId) {
    return {
      eligible: false,
      discountPct: 0,
      discountCr: 0,
      finalPriceCr: safeRaw,
      sellerSectorId: check.sellerSectorId,
      pilot,
    };
  }

  const targetSectorId = check.sellerSectorId;
  const discountCr = Math.max(0, Math.round((safeRaw * check.discountPct) / 100));
  const finalPriceCr = Math.max(0, safeRaw - discountCr);
  const bs = pilot.baseStates?.[targetSectorId];
  if (!bs?.life || discountCr <= 0) {
    return {
      eligible: false,
      discountPct: 0,
      discountCr: 0,
      finalPriceCr: safeRaw,
      sellerSectorId: targetSectorId,
      pilot,
    };
  }

  const safeDay = Math.max(0, Math.floor(worldDay));
  const nationCfg = sanitizeNationConfig(adminConfig?.nation);
  // eventFund MAY go negative!
  const nextEventFund = Math.round((bs.life.eventFund ?? 0) - discountCr);
  const nextUsed = Math.round((bs.life.shoppingDiscountUsedCr ?? 0) + discountCr);

  let nextPilot = updateBaseLife(pilot, targetSectorId, {
    ...bs.life,
    eventFund: nextEventFund,
    shoppingDiscountUsedCr: nextUsed,
  });

  if (bs.faction === 'allied') {
    nextPilot = {
      ...nextPilot,
      nationLedger: appendNationLedger(
        nextPilot.nationLedger,
        [
          {
            day: safeDay,
            kind: 'khuyen_mai',
            amount: -discountCr,
            sectorId: targetSectorId,
          },
        ],
        nationCfg.ledgerSize
      ),
    };
  }

  return {
    eligible: true,
    discountPct: check.discountPct,
    discountCr,
    finalPriceCr,
    sellerSectorId: targetSectorId,
    pilot: nextPilot,
  };
}

/**
 * Daily & monthly base events tick:
 * 1) Cleans up expired `buildingPausedUntil` and `welfareOverrideUntil`.
 * 2) Logs 1 summary line in base log when a `thang_mua_sam` instance ends.
 * 3) On new month: runs B1 monthly base event roll per operational base (both factions)
 *    and B3 base government auto-start paid events when fund keeps >= 3 months upkeep.
 */
export function tickBaseEventsForDay(
  pilot: PilotAccount,
  worldDay: number,
  adminConfig?: Partial<AdminConfig> | null,
  rng: () => number = Math.random
): { pilot: PilotAccount; news: WorldNewsEntry[] } {
  const sysCfg = sanitizeEventSystemConfig(adminConfig?.eventSystem);
  if (!sysCfg.enabled) return { pilot, news: [] };

  const safeDay = Math.max(0, Math.floor(worldDay));
  const dpm = sanitizeWorldTimeConfig(adminConfig?.worldTime).daysPerMonth || 30;
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig?.baseLife);
  const scales = sanitizeEventScales(adminConfig?.eventScales);

  let cur = pilot;
  const news: WorldNewsEntry[] = [];

  // 1) Prune expired buildingPausedUntil and welfareOverrideUntil
  let statesChanged = false;
  const nextBaseStates: Record<string, BaseRuntimeState> = {
    ...(cur.baseStates ?? {}),
  };
  for (const [sectorId, bs] of Object.entries(nextBaseStates)) {
    const life = bs?.life;
    if (!life) continue;
    let nextLife = life;
    let lifeChanged = false;

    if (life.buildingPausedUntil) {
      const kept: Record<string, number> = {};
      let pruned = false;
      for (const [bId, until] of Object.entries(life.buildingPausedUntil)) {
        if (safeDay < until) {
          kept[bId] = until;
        } else {
          pruned = true;
        }
      }
      if (pruned) {
        lifeChanged = true;
        nextLife = {
          ...nextLife,
          buildingPausedUntil: Object.keys(kept).length > 0 ? kept : undefined,
        };
      }
    }

    if (
      typeof life.welfareOverrideUntil === 'number' &&
      safeDay >= life.welfareOverrideUntil
    ) {
      lifeChanged = true;
      nextLife = {
        ...nextLife,
        welfareOverrideUntil: undefined,
        welfareOverridePct: undefined,
      };
    }

    if (lifeChanged) {
      statesChanged = true;
      nextBaseStates[sectorId] = { ...bs, life: nextLife };
    }
  }
  if (statesChanged) {
    cur = { ...cur, baseStates: nextBaseStates };
  }

  // 2) Log one summary line in base log when a thang_mua_sam instance finishes
  if (Array.isArray(cur.eventInstances) && cur.eventInstances.length > 0) {
    let instChanged = false;
    const nextInstances = cur.eventInstances.map((inst) => {
      if (
        inst.rowId === EVENT3_THANG_MUA_SAM_ID &&
        inst.sectorId &&
        safeDay >= inst.endDay &&
        inst.meta?.summaryLogged !== true
      ) {
        const bs = cur.baseStates?.[inst.sectorId];
        const usedCr = Math.max(0, Math.round(bs?.life?.shoppingDiscountUsedCr ?? 0));
        const node = getMapNodeById(inst.sectorId);
        const baseName = node?.name ?? inst.sectorId;
        news.push(
          makeBaseEventNewsEntry(
            inst.sectorId,
            safeDay,
            `[${baseName}] Kết thúc Tháng mua sắm: tổng chi khuyến mãi ${usedCr.toLocaleString('vi-VN')} CR.`,
            `[${baseName}] Shopping Month ended: total discount paid ${usedCr.toLocaleString('en-US')} CR.`,
            EVENT3_THANG_MUA_SAM_ID
          )
        );
        if (bs?.life) {
          cur = updateBaseLife(cur, inst.sectorId, {
            ...bs.life,
            shoppingDiscountUsedCr: 0,
          });
        }
        instChanged = true;
        return {
          ...inst,
          meta: { ...(inst.meta ?? {}), summaryLogged: true },
        };
      }
      return inst;
    });
    if (instChanged) {
      cur = { ...cur, eventInstances: nextInstances };
    }
  }

  // 3) Monthly per-base roll & base government auto-start (once per month on month boundary)
  const monthIdx = Math.floor(safeDay / dpm);
  const lastBaseRollMonth = cur.eventCooldowns?.['__base_roll_month__'] ?? -1;
  if (monthIdx > lastBaseRollMonth && monthIdx > 0) {
    for (const node of getMapNodes()) {
      const bs = cur.baseStates?.[node.id];
      const life = bs?.life;
      if (!bs || !life || (bs.faction !== 'allied' && bs.faction !== 'hostile')) {
        continue;
      }

      // B1: monthly base random/card roll
      const rolled = rollBaseEventForSector(cur, node.id, safeDay, adminConfig, rng);
      cur = rolled.pilot;
      if (rolled.news.length > 0) {
        news.push(...rolled.news);
      }

      // B3: base government auto-start paid event (both factions) if fund keeps >= 3 months upkeep
      const updatedBs = cur.baseStates?.[node.id];
      const updatedLife = updatedBs?.life;
      if (!updatedLife) continue;
      const fund = Math.max(0, Math.round(updatedLife.fund ?? 0));
      const { reserve } = getBaseMonthlyUpkeepReserve(
        updatedLife,
        baseLifeCfg,
        adminConfig
      );
      if (fund <= reserve) continue;

      const happiness = getHappinessView(
        updatedLife,
        node.baseType,
        baseLifeCfg
      ).value;
      const dangerScore = getOwnerDangerScore(updatedLife, bs.faction);
      const secBand = getSecurityBandInfoForScore(dangerScore, baseLifeCfg);

      let preferredRowId: string | null = null;
      if (happiness < 55) {
        preferredRowId = EVENT3_TO_CHUC_LE_HOI_ID;
      } else if (secBand.isDangerousOrWorse) {
        preferredRowId = EVENT3_THANG_TRI_AN_ID;
      } else if (getBuildingLevel(updatedLife, 'xuong_che_tao') > 0) {
        preferredRowId = EVENT3_HOI_CHO_GEAR_ID;
      }

      if (preferredRowId) {
        const normalQuote = quotePaidBaseEvent(
          cur,
          node.id,
          preferredRowId,
          'normal',
          safeDay,
          adminConfig
        );
        if (normalQuote.ok && fund - normalQuote.feeCr >= reserve) {
          const aiScale = pickAiEventScale(
            normalQuote.baseFeeCr,
            fund,
            scales,
            sysCfg.aiMaxScaleFundPct
          );
          const scaledQuote = quotePaidBaseEvent(
            cur,
            node.id,
            preferredRowId,
            aiScale.id,
            safeDay,
            adminConfig
          );
          const chosenScale =
            scaledQuote.ok && fund - scaledQuote.feeCr >= reserve
              ? aiScale.id
              : 'normal';
          const started = startPaidBaseEvent(
            cur,
            node.id,
            preferredRowId,
            chosenScale,
            safeDay,
            adminConfig,
            { initiatedBy: 'gov' }
          );
          if (started.ok) {
            cur = started.pilot;
            if (started.news.length > 0) news.push(...started.news);
          }
        }
      }
    }

    cur = {
      ...cur,
      eventCooldowns: {
        ...(cur.eventCooldowns ?? {}),
        __base_roll_month__: monthIdx,
      },
    };
  }

  cur = appendWorldNewsCapped(cur, news, baseLifeCfg.newsSize);
  if (statesChanged || news.length > 0) {
    cur = refreshBaseEffects(cur, adminConfig);
  }
  return { pilot: cur, news };
}

export { BASE_PAID_ROW_IDS, BASE_RANDOM_AND_CARD_ROW_IDS };
