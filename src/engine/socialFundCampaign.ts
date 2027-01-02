/**
 * P2-12 — Social fund campaign ("Kêu gọi ủng hộ").
 *
 * Reuses the existing yearly social fund pool (`life.socialFundPool` / `socialFundPoolYear`),
 * `life.socialFund`, and `camp.socialFund` config from P2-6a without rebuilding pool or monthly inflow.
 * Both factions ('allied' and 'hostile') follow the same rules; hostile bases are government-only.
 */

import { getMapNodeById, getMapNodes } from '../data/maps';
import type {
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BaseSocialFundCampaignState,
  BaseSocialFundTags,
  BaseTypesConfig,
  PilotAccount,
  SectorDefinition,
  SocialFundCampaignActor,
  SocialFundCampaignPurpose,
  WorldNewsEntry,
  WorldTimeConfig,
} from '../types/game';
import { estimateBaseMonthlyUpkeep } from './baseJobs';
import {
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeCampConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeMoodConfig,
} from './baseLifeConfig';
import { getBaseEffectivePopCap } from './capitalScale';
import {
  computeYearlySocialPool,
  getBaseCampCapacity,
  getCampDailyBudget,
  getCampFeedCost,
} from './refugeeCamp';
import { getLoyaltyPct } from './residentMood';

export const ALL_SOCIAL_CAMPAIGN_PURPOSES: readonly SocialFundCampaignPurpose[] = [
  'quoc_phong',
  'cuu_tro',
  'xay_dung',
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function resolveDaysPerMonth(worldTimeCfg?: Partial<WorldTimeConfig> | null): number {
  const raw = worldTimeCfg?.daysPerMonth;
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 1
    ? Math.floor(raw)
    : 30;
}

export function computeSocialCampaignWorldYear(
  day: number,
  worldTimeCfg?: Partial<WorldTimeConfig> | null
): number {
  const safeDay = Math.max(0, Math.floor(Number.isFinite(day) ? day : 0));
  const dpm = resolveDaysPerMonth(worldTimeCfg);
  const startYear =
    typeof worldTimeCfg?.startYear === 'number' &&
    Number.isFinite(worldTimeCfg.startYear)
      ? Math.floor(worldTimeCfg.startYear)
      : 2150;
  const completedMonths = Math.floor(safeDay / dpm);
  return startYear + Math.floor(completedMonths / 12);
}

/**
 * Resolves owner-perspective security band index/key without importing baseLife.ts.
 * For hostile bases, owner score is inverted (`100 - life.score`).
 */
export function isBaseSecurityDangerousOrWorse(
  score: number,
  faction: 'allied' | 'hostile',
  cfg: BaseLifeConfig
): boolean {
  const ownerScore = clamp(
    faction === 'hostile' ? 100 - score : score,
    0,
    100
  );
  const bands =
    cfg.security.bands.length > 0
      ? cfg.security.bands
      : DEFAULT_BASE_LIFE_CONFIG.security.bands;
  let matchedIndex = 0;
  for (let i = 0; i < bands.length; i++) {
    if (bands[i].min <= ownerScore) {
      matchedIndex = i;
    }
  }
  const key = bands[matchedIndex]?.key ?? '';
  if (key === 'nguy_hiem' || key === 'nguy_hiem_cao') return true;
  return matchedIndex >= 3 && key !== 'rat_an_toan' && key !== 'an_toan' && key !== 'trung_binh';
}

export function isBaseThreatenedForCampaign(
  st: BaseRuntimeState,
  cfg: BaseLifeConfig
): boolean {
  if (st.faction !== 'allied' && st.faction !== 'hostile') return false;
  if (st.underAttack) return true;
  if (!st.life) return false;
  return isBaseSecurityDangerousOrWorse(st.life.score, st.faction, cfg);
}

/**
 * P2-12 ITEM 2 willingness formula:
 * clamp((happiness - 30)/50 + loyaltyPct/200 + 0.3 if quoc_phong and base threatened + 0.2 if cuu_tro and camp open, 0, 1)
 */
export function computeSocialCampaignWillingness(params: {
  happiness: number;
  loyaltyPct: number;
  purpose: SocialFundCampaignPurpose;
  isThreatened: boolean;
  campOpen: boolean;
}): number {
  const safeH = clamp(
    Number.isFinite(params.happiness) ? params.happiness : 50,
    0,
    100
  );
  const safeL = clamp(
    Number.isFinite(params.loyaltyPct) ? params.loyaltyPct : 50,
    0,
    100
  );
  const threatBonus =
    params.purpose === 'quoc_phong' && params.isThreatened ? 0.3 : 0;
  const campBonus = params.purpose === 'cuu_tro' && params.campOpen ? 0.2 : 0;
  return clamp((safeH - 30) / 50 + safeL / 200 + threatBonus + campBonus, 0, 1);
}

export interface SocialCampaignEstimate {
  willingness: number;
  refused: boolean;
  estimatedCr: number;
  remainingPool: number;
}

export function estimateSocialCampaignOutcome(params: {
  remainingPool: number;
  happiness: number;
  loyaltyPct: number;
  purpose: SocialFundCampaignPurpose;
  isThreatened: boolean;
  campOpen: boolean;
  rawCfg?: Partial<BaseLifeConfig> | null;
}): SocialCampaignEstimate {
  const cfg = sanitizeBaseLifeConfig(params.rawCfg);
  const sf = sanitizeBaseLifeCampConfig(cfg.camp).socialFund;
  const safePool = Math.max(
    0,
    Math.round(Number.isFinite(params.remainingPool) ? params.remainingPool : 0)
  );
  const willingness = computeSocialCampaignWillingness({
    happiness: params.happiness,
    loyaltyPct: params.loyaltyPct,
    purpose: params.purpose,
    isThreatened: params.isThreatened,
    campOpen: params.campOpen,
  });
  if (willingness < sf.refuseBelowWillingness) {
    return {
      willingness,
      refused: true,
      estimatedCr: 0,
      remainingPool: safePool,
    };
  }
  const estimatedCr = Math.min(
    safePool,
    Math.max(0, Math.floor(safePool * (sf.campaignTakePct / 100) * willingness))
  );
  return {
    willingness,
    refused: false,
    estimatedCr,
    remainingPool: safePool,
  };
}

export type StartCampaignFailureReason =
  | 'disabled'
  | 'invalid_base'
  | 'hostile_gov_only'
  | 'already_running'
  | 'cooldown';

export interface StartCampaignResult {
  ok: boolean;
  reason?: StartCampaignFailureReason;
  pilot: PilotAccount;
  campaign?: BaseSocialFundCampaignState;
  cooldownRemainingDays?: number;
  cooldownRemainingMonths?: number;
}

export interface StartCampaignOptions {
  day?: number;
  rawCfg?: Partial<BaseLifeConfig> | null;
  worldTimeCfg?: Partial<WorldTimeConfig> | null;
}

/**
 * P2-12 ITEM 2: Starts a social fund campaign on a base.
 * - One running per base.
 * - Refused until `cooldownMonths` after the last one started.
 * - Hostile bases: government only.
 */
export function startCampaign(
  pilot: PilotAccount,
  sectorId: string,
  purpose: SocialFundCampaignPurpose,
  by: SocialFundCampaignActor,
  opts?: StartCampaignOptions
): StartCampaignResult {
  const cfg = sanitizeBaseLifeConfig(opts?.rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  const sf = campCfg.socialFund;
  if (!campCfg.enabled || !sf.enabled || !sf.campaignEnabled) {
    return { ok: false, reason: 'disabled', pilot };
  }

  const st = pilot.baseStates?.[sectorId];
  if (
    !st ||
    !st.life ||
    (st.faction !== 'allied' && st.faction !== 'hostile') ||
    st.status !== 'operational'
  ) {
    return { ok: false, reason: 'invalid_base', pilot };
  }

  if (st.faction === 'hostile' && by !== 'government') {
    return { ok: false, reason: 'hostile_gov_only', pilot };
  }

  const life = st.life;
  if (life.socialFundCampaign) {
    return { ok: false, reason: 'already_running', pilot };
  }

  const safeDay = Math.max(
    0,
    Math.floor(
      opts?.day ?? pilot.worldClock?.worldDay ?? life.lastUpdateDay ?? 0
    )
  );
  const dpm = resolveDaysPerMonth(opts?.worldTimeCfg);
  const cooldownDays = Math.max(0, Math.round(sf.cooldownMonths * dpm));

  if (
    typeof life.lastSocialCampaignStartDay === 'number' &&
    Number.isFinite(life.lastSocialCampaignStartDay)
  ) {
    const nextAllowedDay = Math.floor(life.lastSocialCampaignStartDay) + cooldownDays;
    if (safeDay < nextAllowedDay) {
      const remDays = Math.max(1, nextAllowedDay - safeDay);
      const remMonths = Math.max(1, Math.ceil(remDays / dpm));
      return {
        ok: false,
        reason: 'cooldown',
        pilot,
        cooldownRemainingDays: remDays,
        cooldownRemainingMonths: remMonths,
      };
    }
  }

  const durationDays = Math.max(1, Math.round(sf.campaignMonths * dpm));
  const campaign: BaseSocialFundCampaignState = {
    purpose,
    by,
    startDay: safeDay,
    endDay: safeDay + durationDays,
    faction: st.faction,
  };

  return {
    ok: true,
    campaign,
    pilot: {
      ...pilot,
      baseStates: {
        ...pilot.baseStates,
        [sectorId]: {
          ...st,
          life: {
            ...life,
            socialFundCampaign: campaign,
            lastSocialCampaignStartDay: safeDay,
          },
        },
      },
    },
  };
}

/**
 * P2-12 ITEM 2: Cancel an active social fund campaign when a base is lost / captured.
 */
export function cancelSocialFundCampaignOnLoss(
  life: BaseLifeState,
  sectorId: string,
  day: number
): { life: BaseLifeState; news: WorldNewsEntry | null } {
  const active = life.socialFundCampaign;
  if (!active) return { life, news: null };
  const safeDay = Math.max(0, Math.floor(Number.isFinite(day) ? day : 0));
  const nextLife: BaseLifeState = { ...life };
  delete nextLife.socialFundCampaign;
  return {
    life: nextLife,
    news: {
      day: safeDay,
      kind: 'residents',
      sectorId,
      params: {
        type: 'social_campaign_cancelled',
        purpose: active.purpose,
        by: active.by,
      },
    },
  };
}

export interface TickSocialCampaignsResult {
  pilot: PilotAccount;
  news: WorldNewsEntry[];
}

/**
 * P2-12 ITEM 2: Resolve completed (or invalidated) social fund campaigns for the day.
 * Emits one base log line per result (done, refused, or cancelled).
 */
export function tickSocialFundCampaignsForDay(
  pilot: PilotAccount,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    nodes?: readonly SectorDefinition[];
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    worldTimeCfg?: Partial<WorldTimeConfig> | null;
    skipWorldNewsAppend?: boolean;
  }
): TickSocialCampaignsResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  const sf = campCfg.socialFund;
  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const safeDay = Math.max(0, Math.floor(Number.isFinite(day) ? day : 0));
  const worldYear = computeSocialCampaignWorldYear(safeDay, opts?.worldTimeCfg);

  const nodes = opts?.nodes ?? getMapNodes();
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const baseStates = pilot.baseStates;
  if (!baseStates) return { pilot, news: [] };

  let nextBaseStates: Record<string, BaseRuntimeState> | null = null;
  const emittedNews: WorldNewsEntry[] = [];

  for (const [sectorId, st] of Object.entries(baseStates)) {
    const life = st?.life;
    const campaign = life?.socialFundCampaign;
    if (!st || !life || !campaign) continue;

    // Base lost or destroyed while campaign was running -> cancel
    const factionMismatch =
      (st.faction !== 'allied' && st.faction !== 'hostile') ||
      (campaign.faction !== undefined && st.faction !== campaign.faction);
    if (st.status !== 'operational' || factionMismatch) {
      const cancelRes = cancelSocialFundCampaignOnLoss(life, sectorId, safeDay);
      if (!nextBaseStates) nextBaseStates = { ...baseStates };
      nextBaseStates[sectorId] = { ...st, life: cancelRes.life };
      if (cancelRes.news) emittedNews.push(cancelRes.news);
      continue;
    }

    if (safeDay < campaign.endDay) continue;

    const node = nodeById.get(sectorId) ?? getMapNodeById(sectorId);
    const baseType = node?.baseType ?? 'outpost';
    const happiness =
      typeof life.happiness === 'number' && Number.isFinite(life.happiness)
        ? clamp(life.happiness, 0, 100)
        : moodCfg.startHappiness;
    const loyaltyPct = getLoyaltyPct(life, baseType, cfg, {
      baseTypesCfg: opts?.baseTypesCfg,
      baseTypeVariant: node?.baseTypeVariant,
    });
    const isThreatened = isBaseThreatenedForCampaign(st, cfg);
    const campOpen = (life.camp?.pop ?? 0) > 0;

    let remainingPool =
      typeof life.socialFundPool === 'number' &&
      Number.isFinite(life.socialFundPool)
        ? Math.max(0, Math.round(life.socialFundPool))
        : computeYearlySocialPool(life.pop, happiness);
    let poolYear = life.socialFundPoolYear;
    if (poolYear === undefined) {
      poolYear = worldYear;
    } else if (poolYear !== worldYear) {
      remainingPool = computeYearlySocialPool(life.pop, happiness);
      poolYear = worldYear;
    }

    const est = estimateSocialCampaignOutcome({
      remainingPool,
      happiness,
      loyaltyPct,
      purpose: campaign.purpose,
      isThreatened,
      campOpen,
      rawCfg: cfg,
    });

    const nextLife: BaseLifeState = {
      ...life,
      socialFundPool: remainingPool,
      socialFundPoolYear: poolYear,
    };
    delete nextLife.socialFundCampaign;

    if (est.refused) {
      emittedNews.push({
        day: safeDay,
        kind: 'residents',
        sectorId,
        params: {
          type: 'social_campaign_refused',
          purpose: campaign.purpose,
          by: campaign.by,
          amount: 0,
        },
      });
    } else {
      const raised = est.estimatedCr;
      const prevSocial = Math.max(0, Math.round(life.socialFund ?? 0));
      const prevTags: BaseSocialFundTags = { ...(life.socialFundTags ?? {}) };
      prevTags[campaign.purpose] =
        Math.max(0, Math.round(prevTags[campaign.purpose] ?? 0)) + raised;

      nextLife.socialFund = prevSocial + raised;
      nextLife.socialFundPool = Math.max(0, remainingPool - raised);
      nextLife.socialFundTags = prevTags;

      emittedNews.push({
        day: safeDay,
        kind: 'residents',
        sectorId,
        params: {
          type: 'social_campaign_done',
          purpose: campaign.purpose,
          by: campaign.by,
          amount: raised,
        },
      });
    }

    if (!nextBaseStates) nextBaseStates = { ...baseStates };
    nextBaseStates[sectorId] = { ...st, life: nextLife };
  }

  if (!nextBaseStates) return { pilot, news: [] };

  const newsCap = Math.max(10, cfg.newsSize ?? 120);
  const nextWorldNews =
    opts?.skipWorldNewsAppend || emittedNews.length === 0
      ? pilot.worldNews
      : [...(pilot.worldNews ?? []), ...emittedNews].slice(-newsCap);

  return {
    pilot: {
      ...pilot,
      baseStates: nextBaseStates,
      ...(nextWorldNews !== undefined ? { worldNews: nextWorldNews } : {}),
    },
    news: emittedNews,
  };
}

export interface GovAutoSocialCampaignResult {
  pilot: PilotAccount;
  started: Array<{ sectorId: string; purpose: SocialFundCampaignPurpose }>;
}

/**
 * P2-12 ITEM 3: Government auto social fund campaigns (both allied & hostile factions, respects cooldown).
 * - base fund < 3 months of upkeep AND (besieged or security band dangerous or worse) -> quoc_phong
 * - camp open AND social fund < 30 days of camp cost -> cuu_tro
 */
export function runGovernmentAutoSocialCampaigns(
  pilot: PilotAccount,
  day: number,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    nodes?: readonly SectorDefinition[];
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    worldTimeCfg?: Partial<WorldTimeConfig> | null;
  }
): GovAutoSocialCampaignResult {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  const sf = campCfg.socialFund;
  if (!campCfg.enabled || !sf.enabled || !sf.campaignEnabled) {
    return { pilot, started: [] };
  }

  const safeDay = Math.max(0, Math.floor(Number.isFinite(day) ? day : 0));
  const nodes = opts?.nodes ?? getMapNodes();
  let currentPilot = pilot;
  const started: Array<{ sectorId: string; purpose: SocialFundCampaignPurpose }> = [];

  for (const node of nodes) {
    const st = currentPilot.baseStates?.[node.id];
    if (
      !st ||
      !st.life ||
      (st.faction !== 'allied' && st.faction !== 'hostile') ||
      st.status !== 'operational' ||
      st.life.socialFundCampaign
    ) {
      continue;
    }

    const life = st.life;
    const baseFund = Math.max(0, Math.round(life.fund));
    const monthlyUpkeep = estimateBaseMonthlyUpkeep(life, cfg);
    const threatened = isBaseThreatenedForCampaign(st, cfg);

    let chosen: SocialFundCampaignPurpose | null = null;
    if (monthlyUpkeep > 0 && baseFund < 3 * monthlyUpkeep && threatened) {
      chosen = 'quoc_phong';
    } else if ((life.camp?.pop ?? 0) > 0) {
      const maxPop = getBaseEffectivePopCap(life, node.baseType, cfg);
      const campCap = getBaseCampCapacity(life, maxPop, cfg);
      const feed = getCampFeedCost(
        life.camp!.pop,
        campCap,
        campCfg,
        life.campSharePct,
        getCampDailyBudget(node.id, life, cfg)
      );
      const cost30Days = feed.dailyCost * 30;
      const socialBal = Math.max(0, Math.round(life.socialFund ?? 0));
      if (cost30Days > 0 && socialBal < cost30Days) {
        chosen = 'cuu_tro';
      }
    }

    if (!chosen) continue;

    const res = startCampaign(currentPilot, node.id, chosen, 'government', {
      day: safeDay,
      rawCfg: cfg,
      worldTimeCfg: opts?.worldTimeCfg,
    });
    if (res.ok) {
      currentPilot = res.pilot;
      started.push({ sectorId: node.id, purpose: chosen });
    }
  }

  return { pilot: currentPilot, started };
}

export interface SocialCampaignView {
  enabled: boolean;
  active: BaseSocialFundCampaignState | null;
  remainingDays: number;
  cooldownRemainingDays: number;
  cooldownRemainingMonths: number;
  canStart: boolean;
  disabledReason: StartCampaignFailureReason | null;
  estimates: Record<SocialFundCampaignPurpose, SocialCampaignEstimate>;
}

/**
 * Pure UI view helper for BaseResidentsSection's "Quỹ xã hội hóa" block.
 */
export function getSocialCampaignView(
  pilot: PilotAccount,
  sectorId: string,
  rawCfg?: Partial<BaseLifeConfig> | null,
  opts?: {
    day?: number;
    baseTypesCfg?: Partial<BaseTypesConfig> | null;
    worldTimeCfg?: Partial<WorldTimeConfig> | null;
    loyaltyPct?: number;
    happiness?: number;
  }
): SocialCampaignView {
  const cfg = sanitizeBaseLifeConfig(rawCfg);
  const campCfg = sanitizeBaseLifeCampConfig(cfg.camp);
  const sf = campCfg.socialFund;
  const moodCfg = sanitizeBaseLifeMoodConfig(cfg.mood);
  const enabled = campCfg.enabled && sf.enabled && sf.campaignEnabled;
  const st = pilot.baseStates?.[sectorId];
  const life = st?.life;
  const safeDay = Math.max(
    0,
    Math.floor(opts?.day ?? pilot.worldClock?.worldDay ?? life?.lastUpdateDay ?? 0)
  );
  const dpm = resolveDaysPerMonth(opts?.worldTimeCfg);
  const node = getMapNodeById(sectorId);
  const baseType = node?.baseType ?? 'outpost';

  const happiness =
    typeof opts?.happiness === 'number' && Number.isFinite(opts.happiness)
      ? clamp(opts.happiness, 0, 100)
      : typeof life?.happiness === 'number' && Number.isFinite(life.happiness)
        ? clamp(life.happiness, 0, 100)
        : moodCfg.startHappiness;
  const loyaltyPct =
    typeof opts?.loyaltyPct === 'number' && Number.isFinite(opts.loyaltyPct)
      ? clamp(opts.loyaltyPct, 0, 100)
      : life
        ? getLoyaltyPct(life, baseType, cfg, {
            baseTypesCfg: opts?.baseTypesCfg,
            baseTypeVariant: node?.baseTypeVariant,
          })
        : 50;
  const remainingPool =
    typeof life?.socialFundPool === 'number' &&
    Number.isFinite(life.socialFundPool)
      ? Math.max(0, Math.round(life.socialFundPool))
      : computeYearlySocialPool(life?.pop ?? 0, happiness);
  const isThreatened = st ? isBaseThreatenedForCampaign(st, cfg) : false;
  const campOpen = (life?.camp?.pop ?? 0) > 0;

  const estimates = {} as Record<SocialFundCampaignPurpose, SocialCampaignEstimate>;
  for (const purpose of ALL_SOCIAL_CAMPAIGN_PURPOSES) {
    estimates[purpose] = estimateSocialCampaignOutcome({
      remainingPool,
      happiness,
      loyaltyPct,
      purpose,
      isThreatened,
      campOpen,
      rawCfg: cfg,
    });
  }

  const active = life?.socialFundCampaign ?? null;
  const remainingDays = active ? Math.max(0, active.endDay - safeDay) : 0;

  const cooldownDays = Math.max(0, Math.round(sf.cooldownMonths * dpm));
  let cooldownRemainingDays = 0;
  let cooldownRemainingMonths = 0;
  if (
    !active &&
    typeof life?.lastSocialCampaignStartDay === 'number' &&
    Number.isFinite(life.lastSocialCampaignStartDay)
  ) {
    const nextAllowed = Math.floor(life.lastSocialCampaignStartDay) + cooldownDays;
    if (safeDay < nextAllowed) {
      cooldownRemainingDays = nextAllowed - safeDay;
      cooldownRemainingMonths = Math.max(1, Math.ceil(cooldownRemainingDays / dpm));
    }
  }

  let disabledReason: StartCampaignFailureReason | null = null;
  if (!enabled) {
    disabledReason = 'disabled';
  } else if (!st || !life || st.status !== 'operational') {
    disabledReason = 'invalid_base';
  } else if (st.faction === 'hostile') {
    disabledReason = 'hostile_gov_only';
  } else if (st.faction !== 'allied') {
    disabledReason = 'invalid_base';
  } else if (active) {
    disabledReason = 'already_running';
  } else if (cooldownRemainingDays > 0) {
    disabledReason = 'cooldown';
  }

  return {
    enabled,
    active,
    remainingDays,
    cooldownRemainingDays,
    cooldownRemainingMonths,
    canStart: disabledReason === null,
    disabledReason,
    estimates,
  };
}
