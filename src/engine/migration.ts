import { getCachedConfig, setCachedConfig } from './configCache';
import {
  BALANCE_CONFIG,
  cloneActiveSlotsConfig,
  cloneBattlePenaltyConfig,
  cloneBattleRewardsConfig,
  cloneEnrageConfig,
  cloneFluxTransferConfig,
  clonePassiveSlotsConfig,
  cloneSkillTiersConfig,
  cloneSpEconomyConfig,
  cloneStealthConfig,
  DEFAULT_ACTIVE_SLOTS_CONFIG,
  DEFAULT_BATTLE_PENALTY_CONFIG,
  DEFAULT_BATTLE_REWARDS_CONFIG,
  DEFAULT_ENRAGE_CONFIG,
  DEFAULT_FLUX_TRANSFER_CONFIG,
  DEFAULT_PASSIVE_SCALE_AFTER_5,
  DEFAULT_PASSIVE_SLOTS_CONFIG,
  DEFAULT_RESTORE_PCT_CAP,
  DEFAULT_SKILL_CARD_PRICE_MULT,
  DEFAULT_SKILL_MAX_LEVEL,
  DEFAULT_SKILL_TIERS_CONFIG,
  DEFAULT_SKILL_WP_COST_FACTOR,
  DEFAULT_SP_ECONOMY_CONFIG,
  DEFAULT_STEALTH_CONFIG,
  getUnlockedPassiveSlots,
  MAX_SKILL_MAX_LEVEL,
  sanitizeActiveSlotsConfig,
  sanitizeBattlePenaltyConfig,
  sanitizeBattleRewardsConfig,
  sanitizeFluxTransferConfig,
  sanitizeMaxLevel,
  sanitizePassiveScaleAfter5,
  sanitizePassiveSlotsConfig,
  sanitizeRestorePctCap,
  sanitizeSkillCardPriceMult,
  sanitizeSkillMaxLevel,
  sanitizeSkillWpCostFactor,
  sanitizeSpEconomyConfig,
  sanitizeStealthConfig,
} from '../data/balance';
import {
  cloneDefaultEventCaps,
  cloneDefaultEvents,
  cloneDefaultEventScales,
  cloneDefaultEventSystemConfig,
  cloneGameEvent,
  DEFAULT_EVENT_TIMEZONE,
  SYS_EVENT_ENEMY_REINFORCE_ID,
  SYS_EVENT_GALACTIC_FEDERATION_ID,
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_INTEL_FESTIVAL_ID,
  SYS_EVENT_NATIONAL_SUPPORT_ID,
  SYS_EVENT_SCOUT_CONTEST_ID,
  SYS_EVENT_TEMPLATES,
  SYS_EVENT_WP_WEEK_ID,
} from '../data/events';
import {
  sanitizeEventCaps,
  sanitizeEventCooldowns,
  sanitizeEventInstances,
  sanitizeEventMonthlyLosses,
  sanitizeEventScales,
  sanitizeEventSystemConfig,
  sanitizeEventTimezone,
  sanitizeGameEvents,
  sanitizePilotEventState,
} from './events';
import { sanitizePilotTradeRoutes } from './tradeRoutes';
import {
  cloneBuffCardsConfig,
  DEFAULT_BUFF_CARDS_CONFIG,
  sanitizeBuffCardsConfig,
  sanitizePilotActiveBuffs,
  sanitizePilotBuffCards,
} from '../data/buffCards';
import {
  cloneNpcBuffCardsConfig,
  DEFAULT_NPC_BUFF_CARDS_CONFIG,
  sanitizeNpcBuffCardsConfig,
} from './buffCards';
import {
  cloneReinforcementsConfig,
  DEFAULT_MAX_UNITS_PER_SIDE,
  DEFAULT_REINFORCEMENTS_CONFIG,
  DEFAULT_REWARD_SOFT_CAP_UNITS,
  sanitizeBattleSizeOverride,
  sanitizeMaxUnitsPerSide,
  sanitizeReinforcementsConfig,
  sanitizeRewardSoftCapUnits,
  sanitizeSectorSizeRanges,
} from './battleSize';
import {
  cloneStunConfig,
  DEFAULT_STUN_CONFIG,
  sanitizeStunConfig,
} from './stunConfig';
import {
  DEFAULT_CARD_POPUP_END_SCALE_PCT,
  DEFAULT_CARD_POPUP_FLIGHT_DIR,
  DEFAULT_CARD_POPUP_FLIGHT_MS,
  DEFAULT_CARD_POPUP_FONT_MAX_PX,
  DEFAULT_CARD_POPUP_FONT_MIN_PX,
  DEFAULT_CARD_POPUP_FONT_NORMAL_PX,
  DEFAULT_CARD_POPUP_LANE_MAP,
  DEFAULT_CARD_POPUP_LANES_ENABLED,
  DEFAULT_CARD_POPUP_MAX_CONCURRENT,
  DEFAULT_CARD_POPUP_STAGGER_MS,
  DEFAULT_CARD_POPUP_START_SCALE_PCT,
  DEFAULT_CARD_POPUP_ZONE_HEIGHT_PCT,
  DEFAULT_CARD_POPUP_ZONE_WIDTH_PCT,
  sanitizeCardPopupEndScalePct,
  sanitizeCardPopupFlightDir,
  sanitizeCardPopupFlightMs,
  sanitizeCardPopupFontSizes,
  sanitizeCardPopupLaneMap,
  sanitizeCardPopupLanesEnabled,
  sanitizeCardPopupMaxConcurrent,
  sanitizeCardPopupStaggerMs,
  sanitizeCardPopupStartScalePct,
  sanitizeCardPopupZoneHeightPct,
  sanitizeCardPopupZoneWidthPct,
} from '../utils/cardPopupQueue';
import {
  cloneTurnPhaseConfig,
  DEFAULT_TURN_PHASE_CONFIG,
  sanitizeTurnPhaseConfig,
} from './turnPhase';
import {
  clonePrestageConfig,
  DEFAULT_PRESTAGE_CONFIG,
  sanitizePrestageConfig,
} from './prestage';
import {
  cloneBaseSiegeConfig,
  DEFAULT_BASE_SIEGE_CONFIG,
  getBaseSiege,
  sanitizeBaseSiegeConfig,
} from './baseSiege';
import {
  cloneBaseTypesConfig,
  DEFAULT_BASE_TYPES_CONFIG,
  sanitizeBaseTypesConfig,
} from './baseTypes';
import {
  cloneBaseBuffsConfig,
  DEFAULT_BASE_BUFFS_CONFIG,
  sanitizeBaseBuffsConfig,
  sanitizeBaseBuffsMap,
  sanitizeBaseTangVienState,
} from './baseBuffs';
import {
  cloneBaseCaptureConfig,
  DEFAULT_BASE_CAPTURE_CONFIG,
  sanitizeBaseCaptureConfig,
  sanitizeBaseTakeoverState,
} from './baseCapture';
import {
  cloneModuleDropConfig,
  DEFAULT_MODULE_DROP_CONFIG,
  sanitizeModuleDropConfig,
} from './moduleDrop';
import { sanitizeEnrageConfig } from './enrage';
import { sanitizeSectorSupply } from './npcSupply';
import {
  cloneSupplyRewardsConfig,
  DEFAULT_SUPPLY_REWARDS_CONFIG,
  sanitizeSupplyRewardsConfig,
} from './supplyRewards';
import {
  cloneStarterSupportConfig,
  DEFAULT_STARTER_SUPPORT_CONFIG,
  sanitizeStarterSupportConfig,
} from './starterSupport';
import {
  cloneWorldLevelConfig,
  DEFAULT_WORLD_LEVEL_CONFIG,
  sanitizePilotWorldLevelState,
  sanitizeWorldLevelConfig,
} from './worldLevel';
import {
  cloneRookieBoostConfig,
  DEFAULT_ROOKIE_BOOST_CONFIG,
  sanitizePilotRookieBoostState,
  sanitizeRookieBoostConfig,
} from './rookieBoost';
import {
  cloneStorytellerConfig,
  DEFAULT_STORYTELLER_CONFIG,
  sanitizePilotStoryteller,
  sanitizeStorytellerConfig,
} from './worldOps';
import {
  cloneWorldFxConfig,
  DEFAULT_WORLD_FX_CONFIG,
  sanitizePilotWorldFxOps,
  sanitizeWorldFxConfig,
} from './worldFx';
import {
  cloneBaseReinforceConfig,
  DEFAULT_BASE_REINFORCE_CONFIG,
  sanitizeBaseReinforceConfig,
  sanitizePilotBaseReinforcements,
} from './baseReinforce';
import {
  cloneCivilForceConfig,
  DEFAULT_CIVIL_FORCE_CONFIG,
  sanitizeCivilForceConfig,
  sanitizePilotCivilForceState,
} from './civilForce';
import {
  cloneSupplyConvoysConfig,
  DEFAULT_SUPPLY_CONVOYS_CONFIG,
  sanitizePilotSupplyConvoys,
  sanitizeSupplyConvoysConfig,
} from './supplyConvoys';
import {
  cloneFleetEventsConfig,
  DEFAULT_FLEET_EVENTS_CONFIG,
  sanitizeFleetEventsConfig,
  sanitizePilotFleetEvents,
} from './fleetEvents';
import {
  cloneGearMarketConfig,
  DEFAULT_GEAR_MARKET_CONFIG,
  migrateSpareDockToGearStock,
  sanitizeGearMarketConfig,
  sanitizePilotGearShipments,
} from './gearMarket';
import { sanitizePriceOverrides } from './itemPrice';
import {
  cloneCardShopConfig,
  DEFAULT_CARD_SHOP_CONFIG,
  rollCardChestStock,
  rollCardShopStock,
  rollCardShopStocks,
  sanitizeCardChestStock,
  sanitizeCardShopConfig,
  sanitizeCardShopStock,
} from './cardShop';
import {
  cloneVoiceConfig,
  isVoiceConfigEqualToOldDefaults,
  sanitizeVoiceConfig,
} from './voice';
import {
  DEFAULT_BANNER_OPACITY_PCT,
  sanitizeBannerOpacityPct,
} from '../utils/bannerStyle';
import { EMPTY_STAT_BLOCK, MECH_CLASS_LIST } from '../data/classes';
import {
  BUILTIN_ITEM_REGISTRY_TAG,
  EMPTY_EQUIPPED_SLOT_IDS,
  EQUIPMENT_SLOTS,
  getItemTemplate,
  ITEM_TEMPLATES,
  LEGACY_ITEM_ID_TO_TEMPLATE,
} from '../data/items';
import {
  createInitialBaseStates,
  getActiveMap,
  getDefaultSelectedNodeId,
  getFirstAlliedNodeId,
  getMapNodeById,
  getMapNodes,
  sanitizeMapPack,
  setActiveMapPack,
} from '../data/maps';
import {
  CLASS_STARTER_SKILLS,
  getOpeningCardById,
  getSkillById,
  LEGACY_SKILL_ID_MAP,
  sanitizeSkillMods,
  sanitizeSkillTiersConfig,
  SKILLS_LIST,
} from '../data/skills';
import { SUPPLY_TEMPLATES } from '../data/consumables';
import { getModuleTemplateById } from '../data/modules';
import {
  DEFAULT_EXTENDER_LEVELS_PER_SOCKET,
  DEFAULT_EXTENDER_SLOT_COUNT,
  DEFAULT_MAX_SKILL_MODULES_PER_GEAR,
  getUnlockedExtenderCount,
  MAX_EXTENDER_LEVELS_PER_SOCKET,
  MIN_EXTENDER_LEVELS_PER_SOCKET,
  sanitizeExtenderLevelsPerSocket,
  sanitizeGearExtenders,
  sanitizeGearExtendersAcrossPilot,
  sanitizeMaxSkillModulesPerGear,
} from './extenders';
import {
  DEFAULT_ADMIN_SHOP_RARITY_WEIGHTS,
  SHOP_STOCK_CONFIG,
} from '../data/shopConfig';
import type {
  AdminConfig,
  BaseLifeConfig,
  BaseRuntimeState,
  BattleSize,
  BattleKind,
  BattleSpeed,
  BattleViewMode,
  BlackMarketMedalOffer,
  CardShopChestKind,
  ConsumableItem,
  CrateShopConfig,
  CrateShopListing,
  BattleStatusStripConfig,
  FrameFxConfig,
  FrameFxMode,
  GameEvent,
  GearUnit,
  InventoryFilterState,
  ItemInstance,
  ItemLevelsConfig,
  Language,
  MechClassId,
  NationConfig,
  PilotAccount,
  QuickSellFilterConfig,
  ShopItemListing,
  StarterSetConfig,
  PilotResidentsState,
  RelocationLentFleetRecord,
  RelocationOrder,
  RelocationOrderLeg,
  ResidentTransitEntry,
  ResidentsLogEntry,
  ResidentsLogKind,
  SupplyShopListing,
  SupplyShopRefreshState,
  SupplyShopWpListing,
  ThreatAlertConfig,
  ThreatAlertTier,
  ThreatConfig,
  ValueCardShopListing,
  WorldClockSpeedMode,
  WorldClockState,
  WorldNewsEntry,
  WorldTimeConfig,
  WpMarketOffer,
} from '../types/game';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from './baseLifeConfig';
import { sanitizeAutoDeployOrder } from './autoDeployAll';
import { getBaseEffectivePopCap } from './capitalScale';
import { sanitizeBaseLifeState, sanitizeWorldNews } from './baseLife';
import {
  ensureCoreBuildingsOnLife,
  ensureTramVanTaiOnLife,
} from './baseBuildingsEngine';
import {
  cloneForceCommitConfig,
  DEFAULT_FORCE_COMMIT_CONFIG,
  ensureLifeLocalAndPatrolSquads,
  sanitizeBaseForceCommit,
  sanitizeForceCommitConfig,
  sanitizeNationForceCommit,
} from './forceCommit';
import {
  cloneGearRecoveryConfig,
  DEFAULT_GEAR_RECOVERY_CONFIG,
  sanitizeGearRecoveryConfig,
} from './gearRecovery';
import {
  cloneAutoMissionsConfig,
  createDefaultBaseAutoOrders,
  DEFAULT_AUTO_MISSIONS_CONFIG,
  sanitizeAutoMissionsConfig,
  sanitizeAutoRunHistory,
  sanitizeAutoRuns,
  sanitizeBaseAutoOrders,
} from './autoMissions';
import { getBaseModifiers } from './baseModifiers';
import {
  sanitizePilotGovAidState,
  sanitizePilotGovReport,
} from './baseGovernment';
import { sanitizePilotManagers } from './managers';
import {
  sanitizePilotNationInbox,
  sanitizePilotNationLedger,
  sanitizePilotNationWithdraw,
} from './nationInbox';
import { sanitizePilotNationPolicies } from './nationPolicies';
import {
  cloneNationBuffsConfig,
  DEFAULT_NATION_BUFFS_CONFIG,
  sanitizeNationBuffsConfig,
  sanitizePilotNationBuffs,
  sanitizeRevengeStreak,
} from './nationBuffs';
import {
  cloneCapitalDefenseConfig,
  DEFAULT_CAPITAL_DEFENSE_CONFIG,
  sanitizeCapitalDefenseConfig,
} from './capitalDefense';
import {
  cloneBaseCombatSkillsConfig,
  DEFAULT_BASE_COMBAT_SKILLS_CONFIG,
  sanitizeBaseCombatSkillsConfig,
} from '../data/baseCombatSkills';
import {
  cloneCruiseMissileConfig,
  DEFAULT_CRUISE_MISSILE_CONFIG,
  sanitizeCruiseMissileConfig,
} from './cruiseMissile';
import {
  cloneCapitalGuardianConfig,
  DEFAULT_CAPITAL_GUARDIAN_CONFIG,
  sanitizeCapitalGuardianConfig,
  sanitizePilotCapitalGuardians,
} from './capitalGuardian';
import {
  cloneFleetsConfig,
  createInitialPilotFleets,
  DEFAULT_FLEETS_CONFIG,
  ensureCommanderEscortInit,
  sanitizeCmdrEscortOrder,
  sanitizeCommanderLoans,
  sanitizeTaskForces,
  sanitizeFleetsConfig,
  sanitizePilotCmdrEscortShare,
  sanitizePilotCmdrNationSharePct,
  sanitizePilotFleetLog,
  sanitizePilotFleets,
} from './fleets';
import {
  cloneTravelConfig,
  DEFAULT_TRAVEL_CONFIG,
  sanitizePilotGearTransfers,
  sanitizeTravelConfig,
} from './travel';
import {
  cloneAdmiralsConfig,
  DEFAULT_ADMIRALS_CONFIG,
  ensureStartingFleetAdmirals,
  sanitizeAdmiralsConfig,
  sanitizePilotAdmiralsState,
} from './admirals';
import {
  cloneSecretariesConfig,
  DEFAULT_SECRETARIES_CONFIG,
  pruneOrphanSecretaries,
  sanitizePilotSecretaries,
  sanitizeSecretariesConfig,
} from './secretaries';
import {
  cloneRaidsConfig,
  DEFAULT_RAIDS_CONFIG,
  sanitizeRaidsConfig,
} from '../data/raids';
import {
  cloneRaidRewardsConfig,
  DEFAULT_RAID_REWARDS_CONFIG,
  sanitizeRaidRewardsConfig,
} from './raidReward';
import { sanitizePilotRaids } from './raid';
import {
  initEnemyFactionState,
  sanitizePilotEnemyFaction,
  sanitizePilotEnemyManagers,
} from './enemyFaction';
import { sanitizePilotIntelMerchant } from './intelMerchant';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
  sanitizeNationInitConfig,
} from './nationConfig';
export {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
};
import {
  cloneAutoEquipConfig,
  DEFAULT_AUTO_EQUIP_CONFIG,
  sanitizeAutoEquipConfig,
} from '../data/autoEquipConfig';
import { cloneFormationConfig, DEFAULT_FORMATION_CONFIG } from '../data/formationConfig';
import { mergeVisibleUnlockedSectors, neighbours } from './frontline';
import {
  cloneItemLevelsConfig,
  DEFAULT_ITEM_LEVELS_CONFIG,
  getItemLevelKind,
  getTierRequiredLevel,
  sanitizeItemLevelsConfig,
} from './itemLevels';
import {
  DEFAULT_SHIELD_CRACKED_MULT,
  DEFAULT_SHIELD_CRACKED_TURNS,
  DEFAULT_SHIELD_REGEN_CONFIG,
  sanitizeShieldCrackedMult,
  sanitizeShieldCrackedTurns,
  sanitizeShieldDamageOverrides,
  sanitizeShieldRegenConfig,
} from './shieldRegen';
import {
  cloneNpcSupplyConfig,
  DEFAULT_NPC_SUPPLY_CONFIG,
  DEFAULT_SUPPLY_MAX_PER_TYPE_PER_BATTLE,
  sanitizeNpcSupplyConfig,
  sanitizeSupplyMaxPerTypePerBattle,
} from './npcSupply';
import {
  clonePiratesConfig,
  DEFAULT_PIRATES_CONFIG,
  ensureIdle,
  sanitizePirateIncidents,
  sanitizePiratesConfig,
} from './pirates';
import {
  cloneEnemyLevelConfig,
  DEFAULT_ENEMY_LEVEL_CONFIG,
  sanitizeEnemyLevelConfig,
} from './enemyLevel';
import {
  cloneStarterSetConfig,
  DEFAULT_STARTER_SET_CONFIG,
  sanitizeStarterSetConfig,
} from '../data/starterConfig';
import { generateItemInstance, getSellPrice } from './equipment';
import {
  createDefaultSquadFormation,
  migrateLegacySquadFormation,
  sanitizeFormationConfig,
} from './formation';
import { getDefaultInventoryFilterState } from './inventory';
import { DEFAULT_QUICK_SELL_CONFIG } from './quickSell';
import {
  buildShopOptionsFromState,
  DEFAULT_SUPPLY_SHOP_MAX_QTY,
  DEFAULT_SUPPLY_SHOP_MAX_REFRESHES,
  DEFAULT_SUPPLY_SHOP_MAX_TYPES,
  DEFAULT_SUPPLY_SHOP_MIN_QTY,
  DEFAULT_SUPPLY_SHOP_MIN_TYPES,
  DEFAULT_SUPPLY_SHOP_REFRESH_BASE_COST,
  DEFAULT_SUPPLY_WP_DUP_WEIGHT,
  DEFAULT_SUPPLY_WP_MAX_COPIES,
  DEFAULT_SUPPLY_WP_MIN_TIER,
  DEFAULT_SUPPLY_WP_PRICE_DIVISOR,
  cloneCrateShopConfig,
  DEFAULT_CRATE_SHOP_CONFIG,
  DEFAULT_CRATE_SHOP_PRICE_FACTOR,
  DEFAULT_WP_SHOP_REFRESH_CONFIG,
  cloneWpShopRefreshConfig,
  generateCategorizedShopStock,
  generateSupplyShopStock,
  generateSupplyShopStockWp,
  generateWpMarketOffers,
  getMaxGearLevel,
  hasOperationalShipyard,
  migrateLegacySupplyShopAdminFields,
  rollBlackMarketMedalOffer,
  rollCrateShopStockCredit,
  rollCrateShopStockWp,
  rollVoucherShopStockWp,
  sanitizeBlackMarketMedalOffer,
  sanitizeCrateShopConfig,
  sanitizeCrateShopStock,
  sanitizeSupplyShopConfig,
  sanitizeSupplyShopExtraConfig,
  sanitizeSupplyShopRefresh,
  sanitizeSupplyShopStock,
  sanitizeSupplyShopStockWp,
  sanitizeWpShopRefreshConfig,
  sanitizeWpShopRefreshCount,
} from './shop';
import {
  cloneVoucherConfig,
  DEFAULT_VOUCHER_CONFIG,
  sanitizeOwnedVouchers,
  sanitizeVoucherConfig,
  sanitizeVoucherShopStockWp,
} from '../data/vouchers';
import {
  cloneValueCardShopConfig,
  DEFAULT_VALUE_CARD_SHOP_CONFIG,
  rollValueCardStock,
  sanitizeValueCardShopConfig,
  sanitizeValueCardStock,
} from './valueCardShop';
import { isSkillAllowedForClass, MAX_ACTIVE_SKILL_BAR } from './skills';
import {
  fillEmptyStarterSlotsForPilot,
  grantStarterSetToGear,
} from './starter';
import {
  cloneStarterEventConfig,
  DEFAULT_STARTER_EVENT_CONFIG,
  grantStarterEventPack,
  sanitizeOwnedCards,
  sanitizeStarterEventConfig,
  sanitizeStarterEventGranted,
} from './starterEvent';
import {
  cloneCardTiersConfig,
  DEFAULT_CARD_TIERS_CONFIG,
  sanitizeCardTiersConfig,
} from './cardTiers';
import {
  cloneMysteryBoxesConfig,
  DEFAULT_MYSTERY_BOXES_CONFIG,
  sanitizeMysteryBoxesConfig,
} from '../data/mysteryBoxes';
import {
  cloneMedalsConfig,
  DEFAULT_MEDALS_CONFIG,
  sanitizeMedalsConfig,
  sanitizePilotMedals,
} from './medals';
import {
  cloneMonthlyEconomyConfig,
  DEFAULT_MONTHLY_ECONOMY_CONFIG,
  sanitizeMonthlyEconomyConfig,
} from './monthlyEconomy';
import {
  cloneSupplyBuffMultPct,
  cloneSupplyEconomyConfig,
  cloneSupplyStackConfig,
  DEFAULT_SUPPLY_BUFF_MULT_PCT,
  DEFAULT_SUPPLY_ECONOMY_CONFIG,
  DEFAULT_SUPPLY_LOADOUT_SLOTS,
  DEFAULT_SUPPLY_SCAN_COUNT,
  DEFAULT_SUPPLY_STACK_CONFIG,
  DEFAULT_SUPPLY_USES_PER_TURN,
  getSupplyStackCap,
  sanitizeConsumables,
  sanitizeSupplyBuffMultPct,
  sanitizeSupplyEconomyConfig,
  sanitizeSupplyLoadout,
  sanitizeSupplyLoadoutSlots,
  sanitizeSupplyScanCount,
  sanitizeSupplyStackConfig,
  sanitizeSupplyUsesPerTurn,
} from './supplies';
import {
  createDefaultGearUnit,
  createDefaultPilotAccount,
  createDefaultWorldClock,
} from './stats';
import { createDefaultTacticsForClass, sanitizeGearTactics } from './tactics';
import { sanitizeAutoSuppliesConfig } from './supplyAi';
import { ALLOWED_BATTLE_SPEEDS } from '../data/balance';
import { sanitizeStatusDisplayDefaults } from '../utils/statusDisplayPrefs';
import {
  DEFAULT_RADAR_POPUP_BIG_MAX_UNITS,
  DEFAULT_RADAR_POPUP_LARGE_SCALE_PCT,
  DEFAULT_RADAR_POPUP_SMALL_SCALE_PCT,
  DEFAULT_RADAR_POPUP_START_SCALE_PCT,
  sanitizeRadarPopupBigMaxUnits,
  sanitizeRadarPopupLargeScalePct,
  sanitizeRadarPopupSmallScalePct,
  sanitizeRadarPopupStartScalePct,
} from '../utils/radarPopup';

export { createDefaultWorldClock };

export const CURRENT_SAVE_VERSION = 16;

export {
  DEFAULT_EXTENDER_LEVELS_PER_SOCKET,
  DEFAULT_EXTENDER_SLOT_COUNT,
  DEFAULT_MAX_SKILL_MODULES_PER_GEAR,
  MAX_EXTENDER_LEVELS_PER_SOCKET,
  MIN_EXTENDER_LEVELS_PER_SOCKET,
  sanitizeExtenderLevelsPerSocket,
  sanitizeGearExtenders,
  sanitizeGearExtendersAcrossPilot,
  sanitizeMaxSkillModulesPerGear,
};

export const DEFAULT_BOX_CAPACITY = 100;
export const MIN_BOX_CAPACITY = 20;
export const MAX_BOX_CAPACITY = 1000;

export const DEFAULT_WAREHOUSE_CAPACITY = 500;
export const MIN_WAREHOUSE_CAPACITY = 50;
export const MAX_WAREHOUSE_CAPACITY = 2000;

export const WORLD_CLOCK_SPEED_PRESETS: Record<
  Exclude<WorldClockSpeedMode, 'custom'>,
  number
> = {
  fast: 30,
  normal: 180,
  slow: 600,
};
export const MIN_WORLD_CLOCK_SECONDS_PER_DAY = 0.05;
export const MAX_WORLD_CLOCK_SECONDS_PER_DAY = 86400;

export const DEFAULT_WORLD_TIME_CONFIG: WorldTimeConfig = {
  monthSeconds: 300,
  daysPerMonth: 30,
  maxCatchUpDays: 90,
  maxMonthsPerTick: 3,
  pauseInBattle: false,
  tickSeconds: 5,
  startYear: 2150,
  calendarV2: true,
};

export function cloneWorldTimeConfig(
  cfg: WorldTimeConfig = DEFAULT_WORLD_TIME_CONFIG
): WorldTimeConfig {
  return { ...cfg };
}

const worldTimeConfigCache = new WeakMap<object, WorldTimeConfig>();

export function sanitizeWorldTimeConfig(raw: unknown): WorldTimeConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneWorldTimeConfig(DEFAULT_WORLD_TIME_CONFIG);
  }
  const cached = getCachedConfig(worldTimeConfigCache, raw);
  if (cached) return cached;
  const obj = raw as Record<string, unknown>;
  const hasCalendarV2 = obj.calendarV2 === true;
  const monthSeconds =
    typeof obj.monthSeconds === 'number' && Number.isFinite(obj.monthSeconds)
      ? Math.min(999_999_999, Math.max(1, obj.monthSeconds))
      : DEFAULT_WORLD_TIME_CONFIG.monthSeconds;
  const rawDaysPerMonth =
    typeof obj.daysPerMonth === 'number' && Number.isFinite(obj.daysPerMonth)
      ? Math.min(999_999_999, Math.max(0.1, obj.daysPerMonth))
      : DEFAULT_WORLD_TIME_CONFIG.daysPerMonth;
  const rawMaxCatchUpDays =
    typeof obj.maxCatchUpDays === 'number' && Number.isFinite(obj.maxCatchUpDays)
      ? Math.min(999_999_999, Math.max(0, obj.maxCatchUpDays))
      : DEFAULT_WORLD_TIME_CONFIG.maxCatchUpDays;
  const daysPerMonth = hasCalendarV2
    ? rawDaysPerMonth
    : DEFAULT_WORLD_TIME_CONFIG.daysPerMonth;
  const maxCatchUpDays =
    !hasCalendarV2 && rawMaxCatchUpDays === 30 ? 90 : rawMaxCatchUpDays;
  const maxMonthsPerTick =
    typeof obj.maxMonthsPerTick === 'number' &&
    Number.isFinite(obj.maxMonthsPerTick)
      ? Math.min(999_999_999, Math.max(1, Math.floor(obj.maxMonthsPerTick)))
      : DEFAULT_WORLD_TIME_CONFIG.maxMonthsPerTick;
  const pauseInBattle =
    typeof obj.pauseInBattle === 'boolean'
      ? obj.pauseInBattle
      : DEFAULT_WORLD_TIME_CONFIG.pauseInBattle;
  const tickSeconds =
    typeof obj.tickSeconds === 'number' && Number.isFinite(obj.tickSeconds)
      ? Math.min(999_999_999, Math.max(1, obj.tickSeconds))
      : DEFAULT_WORLD_TIME_CONFIG.tickSeconds;
  const startYear =
    typeof obj.startYear === 'number' && Number.isFinite(obj.startYear)
      ? Math.min(999_999_999, Math.max(1, Math.floor(obj.startYear)))
      : (DEFAULT_WORLD_TIME_CONFIG.startYear ?? 2150);

  return setCachedConfig(worldTimeConfigCache, raw, {
    monthSeconds,
    daysPerMonth,
    maxCatchUpDays,
    maxMonthsPerTick,
    pauseInBattle,
    tickSeconds,
    startYear,
    calendarV2: true,
  });
}

export function sanitizeBoxCapacity(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_BOX_CAPACITY;
  }
  return Math.max(
    MIN_BOX_CAPACITY,
    Math.min(MAX_BOX_CAPACITY, Math.round(raw))
  );
}

export function getBoxCapacity(
  adminConfig?: Pick<AdminConfig, 'boxCapacity'> | null
): number {
  return sanitizeBoxCapacity(adminConfig?.boxCapacity);
}

export function sanitizeWarehouseCapacity(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_WAREHOUSE_CAPACITY;
  }
  return Math.max(
    MIN_WAREHOUSE_CAPACITY,
    Math.min(MAX_WAREHOUSE_CAPACITY, Math.round(raw))
  );
}

export function sanitizeWorldClock(raw: unknown): WorldClockState {
  const def = createDefaultWorldClock();
  if (!raw || typeof raw !== 'object') {
    return def;
  }
  const obj = raw as Record<string, unknown>;
  const speedMode: WorldClockSpeedMode =
    obj.speedMode === 'fast' ||
    obj.speedMode === 'normal' ||
    obj.speedMode === 'slow' ||
    obj.speedMode === 'custom'
      ? obj.speedMode
      : 'normal';

  let secondsPerDay: number;
  if (speedMode === 'custom') {
    if (
      typeof obj.secondsPerDay === 'number' &&
      Number.isFinite(obj.secondsPerDay)
    ) {
      secondsPerDay = Math.max(
        MIN_WORLD_CLOCK_SECONDS_PER_DAY,
        Math.min(MAX_WORLD_CLOCK_SECONDS_PER_DAY, obj.secondsPerDay)
      );
    } else {
      secondsPerDay = def.secondsPerDay;
    }
  } else {
    secondsPerDay = WORLD_CLOCK_SPEED_PRESETS[speedMode];
  }

  const worldDay =
    typeof obj.worldDay === 'number' &&
    Number.isFinite(obj.worldDay) &&
    obj.worldDay >= 0
      ? obj.worldDay
      : 0;

  const lastTickAt =
    typeof obj.lastTickAt === 'number' &&
    Number.isFinite(obj.lastTickAt) &&
    obj.lastTickAt >= 0
      ? obj.lastTickAt
      : null;

  const paused = typeof obj.paused === 'boolean' ? obj.paused : false;

  const nextMonthAtDay =
    typeof obj.nextMonthAtDay === 'number' &&
    Number.isFinite(obj.nextMonthAtDay) &&
    obj.nextMonthAtDay >= 0
      ? obj.nextMonthAtDay
      : null;

  const lastSimDay =
    typeof obj.lastSimDay === 'number' &&
    Number.isFinite(obj.lastSimDay) &&
    obj.lastSimDay >= 0
      ? obj.lastSimDay
      : null;

  return {
    worldDay,
    lastTickAt,
    speedMode,
    secondsPerDay,
    paused,
    nextMonthAtDay,
    lastSimDay,
  };
}

export interface PersistedCampaignState {
  pilot: PilotAccount;
  shopStock: ShopItemListing[];
  supplyShopStock?: SupplyShopListing[];
  supplyShopStockWp?: SupplyShopWpListing[];
  voucherShopStockWp?: import('../types/game').VoucherShopListing[];
  valueCardStockCredit?: ValueCardShopListing[];
  valueCardStockWp?: ValueCardShopListing[];
  cardShopStockWp?: string[];
  cardChestStockWp?: CardShopChestKind[];
  crateShopStockWp?: CrateShopListing[];
  crateShopStockCredit?: CrateShopListing[];
  blackMarketOffer?: BlackMarketMedalOffer | null;
  supplyShopRefresh?: SupplyShopRefreshState;
  wpMarketOffers: WpMarketOffer[];
  battlesUntilRestock: number;
  inventoryFilterState: InventoryFilterState;
  quickSellConfig: QuickSellFilterConfig;
  selectedSectorId: string;
  hasSaveData: boolean;
  muted: boolean;
  battleSpeed: BattleSpeed;
  skipAnimations: boolean;
  battleViewMode: BattleViewMode | null;
  language: Language;
  adminConfig: AdminConfig;
}

const VALID_CLASSES = new Set<MechClassId>([
  'striker',
  'interceptor',
  'siege',
  'support',
]);

const VALID_SPEEDS = new Set<BattleSpeed>(ALLOWED_BATTLE_SPEEDS);

export const DEFAULT_NOTICE_DURATION_SEC = 5;
const OLD_DEFAULT_NOTICE_DURATION_SEC = 10;

export function sanitizeNoticeDurationSec(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_NOTICE_DURATION_SEC;
  }
  return Math.max(0, Math.min(120, Math.round(raw)));
}

export function sanitizeAdminUiConfig(
  raw: unknown
): NonNullable<AdminConfig['ui']> {
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    bannerOpacityPct: sanitizeBannerOpacityPct(obj.bannerOpacityPct),
    ...(typeof obj.showAdditionalInfo === 'boolean'
      ? { showAdditionalInfo: obj.showAdditionalInfo }
      : {}),
  };
}

export function sanitizeBannerDefaultsV1(raw: unknown): boolean {
  return raw === true;
}

export const DEFAULT_LOG_EXPANDED_RECENT_ROUNDS = 3;
export const DEFAULT_CARD_FRAMES_PER_ROW_DESKTOP = 3;
export const DEFAULT_CARD_FRAMES_PER_ROW_PHONE = 2;

function sanitizePositiveIntWithDefault(
  raw: unknown,
  defaultValue: number
): number {
  if (raw === undefined) return defaultValue;
  if (raw === null) return 1;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed === '') return 1;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.floor(parsed);
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 1) {
    return 1;
  }
  return Math.floor(raw);
}

export function sanitizeLogExpandedRecentRounds(raw: unknown): number {
  return sanitizePositiveIntWithDefault(
    raw,
    DEFAULT_LOG_EXPANDED_RECENT_ROUNDS
  );
}

export function sanitizeCardFramesPerRowDesktop(raw: unknown): number {
  return sanitizePositiveIntWithDefault(
    raw,
    DEFAULT_CARD_FRAMES_PER_ROW_DESKTOP
  );
}

export function sanitizeCardFramesPerRowPhone(raw: unknown): number {
  return sanitizePositiveIntWithDefault(raw, DEFAULT_CARD_FRAMES_PER_ROW_PHONE);
}

export const FRAME_FX_MODES: readonly FrameFxMode[] = [
  'float',
  'badges',
  'nudge',
  'flash',
  'off',
];

export const DEFAULT_FRAME_FX_FONT_SCALE_PCT = 65;

export const DEFAULT_FRAME_FX_CONFIG: FrameFxConfig & {
  fontScalePct: number;
} = {
  mediumMode: 'float',
  largeMode: 'badges',
  maxTotal: 12,
  fontScalePct: DEFAULT_FRAME_FX_FONT_SCALE_PCT,
};

export function sanitizeFrameFxMode(
  raw: unknown,
  fallback: FrameFxMode
): FrameFxMode {
  return typeof raw === 'string' &&
    (FRAME_FX_MODES as readonly string[]).includes(raw)
    ? (raw as FrameFxMode)
    : fallback;
}

export function sanitizeFrameFxMaxTotal(raw: unknown): number {
  return sanitizePositiveIntWithDefault(raw, DEFAULT_FRAME_FX_CONFIG.maxTotal);
}

export function sanitizeFrameFxFontScalePct(raw: unknown): number {
  const parsed =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && raw.trim() !== ''
      ? Number(raw)
      : NaN;
  if (!Number.isFinite(parsed)) return DEFAULT_FRAME_FX_FONT_SCALE_PCT;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

export function sanitizeFrameFxConfig(
  raw?: unknown
): FrameFxConfig & { fontScalePct: number } {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined;
  return {
    mediumMode: sanitizeFrameFxMode(
      src?.mediumMode,
      DEFAULT_FRAME_FX_CONFIG.mediumMode
    ),
    largeMode: sanitizeFrameFxMode(
      src?.largeMode,
      DEFAULT_FRAME_FX_CONFIG.largeMode
    ),
    maxTotal: sanitizeFrameFxMaxTotal(src?.maxTotal),
    fontScalePct: sanitizeFrameFxFontScalePct(src?.fontScalePct),
  };
}

export const DEFAULT_BATTLE_STATUS_STRIP_CONFIG: BattleStatusStripConfig = {
  enabled: true,
};

export function sanitizeBattleStatusStripConfig(
  raw?: unknown
): BattleStatusStripConfig {
  const src =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined;
  return {
    enabled:
      typeof src?.enabled === 'boolean'
        ? src.enabled
        : DEFAULT_BATTLE_STATUS_STRIP_CONFIG.enabled,
  };
}

export const DEFAULT_THREAT_CONFIG: ThreatConfig = {
  enemyCountEnabled: true,
  enemyGearEnabled: true,
  alert: {
    enabled: false,
    tiers: [
      { minBases: 3, shipPct: 10, gearPlus: 1 },
      { minBases: 6, shipPct: 20, gearPlus: 2 },
      { minBases: 10, shipPct: 30, gearPlus: 3 },
      { minBases: 15, shipPct: 50, gearPlus: 4 },
    ],
    maxShipPct: 100,
    maxGearPlus: 6,
    minPlusOneShip: true,
    rewardSharePct: 50,
    kinds: {
      assault: true,
      defend: true,
      patrol: true,
      mission: true,
      event: true,
      raid: false,
    },
  },
  templateAdded: false,
};

export function cloneThreatConfig(
  cfg: ThreatConfig = DEFAULT_THREAT_CONFIG
): ThreatConfig {
  return {
    enemyCountEnabled: cfg.enemyCountEnabled,
    enemyGearEnabled: cfg.enemyGearEnabled,
    alert: {
      enabled: cfg.alert.enabled,
      tiers: cfg.alert.tiers.map((row) => ({ ...row })),
      maxShipPct: cfg.alert.maxShipPct,
      maxGearPlus: cfg.alert.maxGearPlus,
      minPlusOneShip: cfg.alert.minPlusOneShip,
      rewardSharePct: cfg.alert.rewardSharePct,
      kinds: { ...cfg.alert.kinds },
    },
    templateAdded: cfg.templateAdded,
    ...(cfg.reinforceOffApplied !== undefined
      ? { reinforceOffApplied: cfg.reinforceOffApplied }
      : {}),
  };
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.round(raw)));
}

function sanitizeThreatAlertTiers(raw: unknown): ThreatAlertTier[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_THREAT_CONFIG.alert.tiers.map((row) => ({ ...row }));
  }
  const byMinBases = new Map<number, ThreatAlertTier>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.minBases !== 'number' || !Number.isFinite(rec.minBases)) {
      continue;
    }
    const minBases = Math.max(1, Math.round(rec.minBases));
    const shipPct = clampInt(rec.shipPct, 0, 100, 0);
    const gearPlus = clampInt(rec.gearPlus, 0, 999999999, 0);
    byMinBases.delete(minBases);
    byMinBases.set(minBases, { minBases, shipPct, gearPlus });
  }
  return Array.from(byMinBases.values())
    .sort((a, b) => a.minBases - b.minBases)
    .slice(0, 10);
}

const THREAT_BATTLE_KINDS: readonly BattleKind[] = [
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
  'raid',
];

export function sanitizeThreatConfig(raw?: unknown): ThreatConfig {
  if (!raw || typeof raw !== 'object') {
    return cloneThreatConfig(DEFAULT_THREAT_CONFIG);
  }
  const src = raw as Record<string, unknown>;
  const rawAlert =
    src.alert && typeof src.alert === 'object'
      ? (src.alert as Record<string, unknown>)
      : undefined;
  const rawKinds =
    rawAlert?.kinds && typeof rawAlert.kinds === 'object'
      ? (rawAlert.kinds as Record<string, unknown>)
      : undefined;
  const kinds = { ...DEFAULT_THREAT_CONFIG.alert.kinds };
  if (rawKinds) {
    for (const k of THREAT_BATTLE_KINDS) {
      if (typeof rawKinds[k] === 'boolean') {
        kinds[k] = rawKinds[k] as boolean;
      }
    }
  }
  const alert: ThreatAlertConfig = {
    enabled: false,
    tiers: sanitizeThreatAlertTiers(rawAlert?.tiers),
    maxShipPct: clampInt(
      rawAlert?.maxShipPct,
      0,
      100,
      DEFAULT_THREAT_CONFIG.alert.maxShipPct
    ),
    maxGearPlus: clampInt(
      rawAlert?.maxGearPlus,
      0,
      999999999,
      DEFAULT_THREAT_CONFIG.alert.maxGearPlus
    ),
    minPlusOneShip:
      typeof rawAlert?.minPlusOneShip === 'boolean'
        ? rawAlert.minPlusOneShip
        : DEFAULT_THREAT_CONFIG.alert.minPlusOneShip,
    rewardSharePct: clampInt(
      rawAlert?.rewardSharePct,
      0,
      100,
      DEFAULT_THREAT_CONFIG.alert.rewardSharePct
    ),
    kinds,
  };
  return {
    enemyCountEnabled:
      typeof src.enemyCountEnabled === 'boolean'
        ? src.enemyCountEnabled
        : DEFAULT_THREAT_CONFIG.enemyCountEnabled,
    enemyGearEnabled:
      typeof src.enemyGearEnabled === 'boolean'
        ? src.enemyGearEnabled
        : DEFAULT_THREAT_CONFIG.enemyGearEnabled,
    alert,
    templateAdded:
      typeof src.templateAdded === 'boolean'
        ? src.templateAdded
        : DEFAULT_THREAT_CONFIG.templateAdded,
    ...(typeof src.reinforceOffApplied === 'boolean'
      ? { reinforceOffApplied: src.reinforceOffApplied }
      : {}),
  };
}

export function createDefaultAdminConfig(): AdminConfig {
  return {
    godMode: false,
    oneHitKills: false,
    alwaysWin: false,
    rewardMultiplier: BALANCE_CONFIG.rewardMultDefault,
    rewardSoftCapUnits: DEFAULT_REWARD_SOFT_CAP_UNITS,
    maxUnitsPerSide: DEFAULT_MAX_UNITS_PER_SIDE,
    battleSizeOverride: null,
    sectorSizeRanges: {},
    softEnrageEnabled: true,
    enrage: cloneEnrageConfig(DEFAULT_ENRAGE_CONFIG),
    battleRewards: cloneBattleRewardsConfig(DEFAULT_BATTLE_REWARDS_CONFIG),
    battlePenalty: cloneBattlePenaltyConfig(DEFAULT_BATTLE_PENALTY_CONFIG),
    vouchers: cloneVoucherConfig(DEFAULT_VOUCHER_CONFIG),
    valueCardShop: cloneValueCardShopConfig(DEFAULT_VALUE_CARD_SHOP_CONFIG),
    forceBoss: false,
    battleLevelOffsetOverride: null,
    maxLevel: BALANCE_CONFIG.maxLevel,
    enemyLevel: {
      ...cloneEnemyLevelConfig(DEFAULT_ENEMY_LEVEL_CONFIG),
      rangesV2Applied: true,
    },
    shopMinStock: SHOP_STOCK_CONFIG.minStockPerCategory,
    shopMaxStock: SHOP_STOCK_CONFIG.maxStockPerCategory,
    shopRarityWeights: { ...DEFAULT_ADMIN_SHOP_RARITY_WEIGHTS },
    shopPriceMultiplier: 1.0,
    wpRefresh: cloneWpShopRefreshConfig(DEFAULT_WP_SHOP_REFRESH_CONFIG),
    formation: cloneFormationConfig(DEFAULT_FORMATION_CONFIG),
    autoEquip: cloneAutoEquipConfig(DEFAULT_AUTO_EQUIP_CONFIG),
    starterSet: cloneStarterSetConfig(DEFAULT_STARTER_SET_CONFIG),
    iconCatalogMods: [],
    cardPopupStaggerMs: DEFAULT_CARD_POPUP_STAGGER_MS,
    cardPopupFlightMs: DEFAULT_CARD_POPUP_FLIGHT_MS,
    cardPopupMaxConcurrent: DEFAULT_CARD_POPUP_MAX_CONCURRENT,
    cardPopupZoneWidthPct: DEFAULT_CARD_POPUP_ZONE_WIDTH_PCT,
    cardPopupZoneHeightPct: DEFAULT_CARD_POPUP_ZONE_HEIGHT_PCT,
    cardPopupStartScalePct: DEFAULT_CARD_POPUP_START_SCALE_PCT,
    cardPopupEndScalePct: DEFAULT_CARD_POPUP_END_SCALE_PCT,
    cardPopupLanesEnabled: DEFAULT_CARD_POPUP_LANES_ENABLED,
    cardPopupFlightDir: DEFAULT_CARD_POPUP_FLIGHT_DIR,
    cardPopupLaneMap: { ...DEFAULT_CARD_POPUP_LANE_MAP },
    cardPopupFontMinPx: DEFAULT_CARD_POPUP_FONT_MIN_PX,
    cardPopupFontNormalPx: DEFAULT_CARD_POPUP_FONT_NORMAL_PX,
    cardPopupFontMaxPx: DEFAULT_CARD_POPUP_FONT_MAX_PX,
    radarPopupStartScalePct: DEFAULT_RADAR_POPUP_START_SCALE_PCT,
    radarPopupSmallScalePct: DEFAULT_RADAR_POPUP_SMALL_SCALE_PCT,
    radarPopupLargeScalePct: DEFAULT_RADAR_POPUP_LARGE_SCALE_PCT,
    radarPopupBigMaxUnits: DEFAULT_RADAR_POPUP_BIG_MAX_UNITS,
    shieldRegen: { ...DEFAULT_SHIELD_REGEN_CONFIG },
    spEconomy: cloneSpEconomyConfig(DEFAULT_SP_ECONOMY_CONFIG),
    fluxTransfer: cloneFluxTransferConfig(DEFAULT_FLUX_TRANSFER_CONFIG),
    supplyEconomy: cloneSupplyEconomyConfig(DEFAULT_SUPPLY_ECONOMY_CONFIG),
    supplyStack: cloneSupplyStackConfig(DEFAULT_SUPPLY_STACK_CONFIG),
    shieldCrackedMult: DEFAULT_SHIELD_CRACKED_MULT,
    shieldCrackedTurns: DEFAULT_SHIELD_CRACKED_TURNS,
    shieldDamageOverrides: {},
    boxCapacity: DEFAULT_BOX_CAPACITY,
    warehouseCapacity: DEFAULT_WAREHOUSE_CAPACITY,
    ignoreFrontline: false,
    noticeDurationSec: DEFAULT_NOTICE_DURATION_SEC,
    ui: { bannerOpacityPct: DEFAULT_BANNER_OPACITY_PCT },
    bannerDefaultsV1: true,
    logExpandedRecentRounds: DEFAULT_LOG_EXPANDED_RECENT_ROUNDS,
    cardFramesPerRowDesktop: DEFAULT_CARD_FRAMES_PER_ROW_DESKTOP,
    cardFramesPerRowPhone: DEFAULT_CARD_FRAMES_PER_ROW_PHONE,
    frameFx: { ...DEFAULT_FRAME_FX_CONFIG },
    battleStatusStrip: { ...DEFAULT_BATTLE_STATUS_STRIP_CONFIG },
    supplyLoadoutSlots: DEFAULT_SUPPLY_LOADOUT_SLOTS,
    supplyUsesPerTurn: DEFAULT_SUPPLY_USES_PER_TURN,
    supplyBuffMultPct: cloneSupplyBuffMultPct(DEFAULT_SUPPLY_BUFF_MULT_PCT),
    supplyScanCount: DEFAULT_SUPPLY_SCAN_COUNT,
    supplyShopMinTypes: DEFAULT_SUPPLY_SHOP_MIN_TYPES,
    supplyShopMaxTypes: DEFAULT_SUPPLY_SHOP_MAX_TYPES,
    supplyShopMinQty: DEFAULT_SUPPLY_SHOP_MIN_QTY,
    supplyShopMaxQty: DEFAULT_SUPPLY_SHOP_MAX_QTY,
    supplyShopMaxRefreshes: DEFAULT_SUPPLY_SHOP_MAX_REFRESHES,
    supplyShopRefreshBaseCost: DEFAULT_SUPPLY_SHOP_REFRESH_BASE_COST,
    supplyWpPriceDivisor: DEFAULT_SUPPLY_WP_PRICE_DIVISOR,
    supplyWpMinTier: DEFAULT_SUPPLY_WP_MIN_TIER,
    supplyWpDupWeight: DEFAULT_SUPPLY_WP_DUP_WEIGHT,
    supplyWpMaxCopies: DEFAULT_SUPPLY_WP_MAX_COPIES,
    extenderLevelsPerSocket: DEFAULT_EXTENDER_LEVELS_PER_SOCKET,
    maxSkillModulesPerGear: DEFAULT_MAX_SKILL_MODULES_PER_GEAR,
    itemLevels: cloneItemLevelsConfig(DEFAULT_ITEM_LEVELS_CONFIG),
    moduleDrop: cloneModuleDropConfig(DEFAULT_MODULE_DROP_CONFIG),
    pirates: clonePiratesConfig(DEFAULT_PIRATES_CONFIG),
    turnPhase: cloneTurnPhaseConfig(DEFAULT_TURN_PHASE_CONFIG),
    prestage: clonePrestageConfig(DEFAULT_PRESTAGE_CONFIG),
    stealth: cloneStealthConfig(DEFAULT_STEALTH_CONFIG),
    npcSupply: cloneNpcSupplyConfig(DEFAULT_NPC_SUPPLY_CONFIG),
    supplyMaxPerTypePerBattle: DEFAULT_SUPPLY_MAX_PER_TYPE_PER_BATTLE,
    skillMaxLevel: DEFAULT_SKILL_MAX_LEVEL,
    passiveScaleAfter5: DEFAULT_PASSIVE_SCALE_AFTER_5,
    restorePctCap: DEFAULT_RESTORE_PCT_CAP,
    passiveSlots: clonePassiveSlotsConfig(DEFAULT_PASSIVE_SLOTS_CONFIG),
    activeSlots: cloneActiveSlotsConfig(DEFAULT_ACTIVE_SLOTS_CONFIG),
    skillTiers: cloneSkillTiersConfig(DEFAULT_SKILL_TIERS_CONFIG),
    skillWpCostFactor: DEFAULT_SKILL_WP_COST_FACTOR,
    skillCardPriceMult: DEFAULT_SKILL_CARD_PRICE_MULT,
    priceOverrides: {},
    supplyRewards: cloneSupplyRewardsConfig(DEFAULT_SUPPLY_REWARDS_CONFIG),
    crateShop: cloneCrateShopConfig(DEFAULT_CRATE_SHOP_CONFIG),
    starterEvent: cloneStarterEventConfig(DEFAULT_STARTER_EVENT_CONFIG),
    starterSupport: cloneStarterSupportConfig(DEFAULT_STARTER_SUPPORT_CONFIG),
    worldLevel: cloneWorldLevelConfig(DEFAULT_WORLD_LEVEL_CONFIG),
    rookieBoost: cloneRookieBoostConfig(DEFAULT_ROOKIE_BOOST_CONFIG),
    baseSiege: cloneBaseSiegeConfig(DEFAULT_BASE_SIEGE_CONFIG),
    baseTypes: cloneBaseTypesConfig(DEFAULT_BASE_TYPES_CONFIG),
    baseBuffs: cloneBaseBuffsConfig(DEFAULT_BASE_BUFFS_CONFIG),
    baseCapture: cloneBaseCaptureConfig(DEFAULT_BASE_CAPTURE_CONFIG),
    forceCommit: cloneForceCommitConfig(DEFAULT_FORCE_COMMIT_CONFIG),
    gearRecovery: cloneGearRecoveryConfig(DEFAULT_GEAR_RECOVERY_CONFIG),
    autoMissions: cloneAutoMissionsConfig(DEFAULT_AUTO_MISSIONS_CONFIG),
    storyteller: cloneStorytellerConfig(DEFAULT_STORYTELLER_CONFIG),
    worldFx: cloneWorldFxConfig(DEFAULT_WORLD_FX_CONFIG),
    baseReinforce: cloneBaseReinforceConfig(DEFAULT_BASE_REINFORCE_CONFIG),
    civilForce: cloneCivilForceConfig(DEFAULT_CIVIL_FORCE_CONFIG),
    supplyConvoys: cloneSupplyConvoysConfig(DEFAULT_SUPPLY_CONVOYS_CONFIG),
    fleetEvents: cloneFleetEventsConfig(DEFAULT_FLEET_EVENTS_CONFIG),
    gearMarket: cloneGearMarketConfig(DEFAULT_GEAR_MARKET_CONFIG),
    nationBuffs: cloneNationBuffsConfig(DEFAULT_NATION_BUFFS_CONFIG),
    capitalDefense: cloneCapitalDefenseConfig(DEFAULT_CAPITAL_DEFENSE_CONFIG),
    capitalGuardian: cloneCapitalGuardianConfig(DEFAULT_CAPITAL_GUARDIAN_CONFIG),
    baseCombatSkills: cloneBaseCombatSkillsConfig(DEFAULT_BASE_COMBAT_SKILLS_CONFIG),
    cruiseMissile: cloneCruiseMissileConfig(DEFAULT_CRUISE_MISSILE_CONFIG),
    fleets: cloneFleetsConfig(DEFAULT_FLEETS_CONFIG),
    travel: cloneTravelConfig(DEFAULT_TRAVEL_CONFIG),
    admirals: cloneAdmiralsConfig(DEFAULT_ADMIRALS_CONFIG),
    secretaries: cloneSecretariesConfig(DEFAULT_SECRETARIES_CONFIG),
    raids: cloneRaidsConfig(DEFAULT_RAIDS_CONFIG),
    raidRewards: cloneRaidRewardsConfig(DEFAULT_RAID_REWARDS_CONFIG),
    buffCards: cloneBuffCardsConfig(DEFAULT_BUFF_CARDS_CONFIG),
    npcBuffCards: cloneNpcBuffCardsConfig(DEFAULT_NPC_BUFF_CARDS_CONFIG),
    voice: cloneVoiceConfig(),
    cardTiers: cloneCardTiersConfig(DEFAULT_CARD_TIERS_CONFIG),
    mysteryBoxes: cloneMysteryBoxesConfig(DEFAULT_MYSTERY_BOXES_CONFIG),
    medals: cloneMedalsConfig(DEFAULT_MEDALS_CONFIG),
    monthlyEconomy: cloneMonthlyEconomyConfig(DEFAULT_MONTHLY_ECONOMY_CONFIG),
    showMonthReport: true,
    skillMods: [],
    cardShop: cloneCardShopConfig(DEFAULT_CARD_SHOP_CONFIG),
    mapPack: null,
    events: cloneDefaultEvents(),
    eventCaps: cloneDefaultEventCaps(),
    eventTimezone: DEFAULT_EVENT_TIMEZONE,
    eventScales: cloneDefaultEventScales(),
    eventSystem: cloneDefaultEventSystemConfig(),
    events3V1: true,
    reinforcements: cloneReinforcementsConfig(DEFAULT_REINFORCEMENTS_CONFIG),
    stun: cloneStunConfig(DEFAULT_STUN_CONFIG),
    worldTime: cloneWorldTimeConfig(DEFAULT_WORLD_TIME_CONFIG),
    threat: {
      ...cloneThreatConfig(DEFAULT_THREAT_CONFIG),
      reinforceOffApplied: true,
    },
    baseLife: cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG),
    nation: cloneNationConfig(DEFAULT_NATION_CONFIG),
    switchesOnV1: true,
    skillMaxV30: true,
    intelBagMigrated: true,
    eventsMonthV1: true,
    merchantEventsV1: true,
    galacticFederationEventV1: true,
    wpWeekMonthsV1: true,
    voiceV2Applied: true,
    supplyPassiveV2Applied: true,
    policiesV2Applied: true,
    showRawI18nKeys: false,
  };
}

const SYS_EVENT_ID_SET = new Set<string>([
  SYS_EVENT_GOLDEN_HOUR_ID,
  SYS_EVENT_GALACTIC_FEDERATION_ID,
  SYS_EVENT_NATIONAL_SUPPORT_ID,
  SYS_EVENT_WP_WEEK_ID,
  SYS_EVENT_ENEMY_REINFORCE_ID,
  SYS_EVENT_INTEL_FESTIVAL_ID,
  SYS_EVENT_SCOUT_CONTEST_ID,
]);

export function sanitizeSwitchesOnV1(raw: unknown): boolean {
  return raw === true;
}

export function applyDefaultSwitchesOn(adminConfig: AdminConfig): AdminConfig {
  if (adminConfig.switchesOnV1 === true) {
    return adminConfig;
  }
  const baseNation = sanitizeNationConfig(adminConfig.nation);
  const nextNation: NationConfig = {
    ...baseNation,
    switches: { ...DEFAULT_NATION_CONFIG.switches },
  };
  const baseLife = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const nextBaseLife: BaseLifeConfig = {
    ...baseLife,
    switches: { ...DEFAULT_BASE_LIFE_CONFIG.switches },
  };
  const baseThreat = sanitizeThreatConfig(adminConfig.threat);
  const nextThreat: ThreatConfig = {
    ...baseThreat,
    enemyCountEnabled: true,
    enemyGearEnabled: true,
    alert: {
      ...baseThreat.alert,
      enabled: false,
      kinds: {
        ...baseThreat.alert.kinds,
        patrol: true,
        mission: true,
        event: true,
      },
    },
  };
  const baseCrateShop = sanitizeCrateShopConfig(adminConfig.crateShop);
  const nextCrateShop: CrateShopConfig = {
    ...baseCrateShop,
    priceFactor: {
      creditPct:
        baseCrateShop.priceFactor?.creditPct ??
        DEFAULT_CRATE_SHOP_PRICE_FACTOR.creditPct,
      enabled: true,
    },
  };
  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const nextEvents: GameEvent[] = baseEvents.map((ev) =>
    ev.createdBy === 'sys' &&
    SYS_EVENT_ID_SET.has(ev.id) &&
    ev.id !== SYS_EVENT_ENEMY_REINFORCE_ID
      ? { ...ev, enabled: true }
      : ev
  );
  const rawAutoSupplies = (adminConfig as unknown as Record<string, unknown>)
    .autoSupplies;
  const upgradedAutoSupplies =
    rawAutoSupplies !== undefined
      ? {
          ...sanitizeAutoSuppliesConfig(rawAutoSupplies),
          enabled: true,
        }
      : undefined;
  return {
    ...adminConfig,
    ...(upgradedAutoSupplies !== undefined
      ? { autoSupplies: upgradedAutoSupplies }
      : {}),
    nation: nextNation,
    baseLife: nextBaseLife,
    threat: nextThreat,
    crateShop: nextCrateShop,
    events: nextEvents,
    switchesOnV1: true,
  };
}

export function sanitizeSkillMaxV30(raw: unknown): boolean {
  return raw === true;
}

export function applyDefaultSkillMaxV30(adminConfig: AdminConfig): AdminConfig {
  if (adminConfig.skillMaxV30 === true) {
    return adminConfig;
  }
  const cur = sanitizeSkillMaxLevel(adminConfig.skillMaxLevel);
  return {
    ...adminConfig,
    skillMaxLevel: cur === 5 ? DEFAULT_SKILL_MAX_LEVEL : cur,
    skillMaxV30: true,
  };
}

export function sanitizeIntelBagMigrated(raw: unknown): boolean {
  return raw === true;
}

export function sanitizeEventsMonthV1(raw: unknown): boolean {
  return raw === true;
}

export function applyEventsMonthV1Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.eventsMonthV1 === true) {
    return adminConfig;
  }
  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const goldenTpl = SYS_EVENT_TEMPLATES.find(
    (ev) => ev.id === SYS_EVENT_GOLDEN_HOUR_ID
  );
  const nationalTpl = SYS_EVENT_TEMPLATES.find(
    (ev) => ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID
  );
  let hasNational = false;
  const nextEvents: GameEvent[] = baseEvents.map((ev) => {
    if (ev.id === SYS_EVENT_GOLDEN_HOUR_ID && goldenTpl) {
      return {
        ...cloneGameEvent(goldenTpl),
        enabled: ev.enabled,
      };
    }
    if (ev.id === SYS_EVENT_NATIONAL_SUPPORT_ID) {
      hasNational = true;
      return ev;
    }
    return ev;
  });
  if (!hasNational && nationalTpl) {
    nextEvents.push({
      ...cloneGameEvent(nationalTpl),
      enabled: true,
    });
  }
  return {
    ...adminConfig,
    events: nextEvents,
    eventCaps: cloneDefaultEventCaps(),
    eventsMonthV1: true,
  };
}

export function sanitizeWpWeekMonthsV1(raw: unknown): boolean {
  return raw === true;
}

export function applyWpWeekMonthsV1Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.wpWeekMonthsV1 === true) {
    return adminConfig;
  }
  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const wpTpl = SYS_EVENT_TEMPLATES.find(
    (ev) => ev.id === SYS_EVENT_WP_WEEK_ID
  );
  const nextEvents: GameEvent[] = baseEvents.map((ev) => {
    if (ev.id !== SYS_EVENT_WP_WEEK_ID || !wpTpl) {
      return ev;
    }
    const noStartDelay =
      typeof ev.startAfterMonths !== 'number' || ev.startAfterMonths <= 0;
    const isUntouchedDefault =
      ev.duration.kind === 'untilOff' && noStartDelay;
    if (!isUntouchedDefault) {
      return ev;
    }
    return {
      ...cloneGameEvent(wpTpl),
      enabled: ev.enabled,
    };
  });
  return {
    ...adminConfig,
    events: nextEvents,
    wpWeekMonthsV1: true,
  };
}

export function applyThreatReinforceOffMigration(
  adminConfig: AdminConfig
): AdminConfig {
  const baseThreat = sanitizeThreatConfig(adminConfig.threat);
  if (baseThreat.reinforceOffApplied === true) {
    return adminConfig;
  }
  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const nextEvents = baseEvents.map((ev) =>
    ev.id === SYS_EVENT_ENEMY_REINFORCE_ID ? { ...ev, enabled: false } : ev
  );
  return {
    ...adminConfig,
    events: nextEvents,
    threat: {
      ...baseThreat,
      reinforceOffApplied: true,
    },
  };
}

export function applyEnemyLevelRangesV2Migration(
  adminConfig: AdminConfig
): AdminConfig {
  const base = sanitizeEnemyLevelConfig(adminConfig.enemyLevel);
  if (base.rangesV2Applied === true) {
    return adminConfig;
  }
  return {
    ...adminConfig,
    enemyLevel: {
      ...base,
      ranges: {
        patrol: { ...DEFAULT_ENEMY_LEVEL_CONFIG.ranges.patrol },
        pirate: { ...DEFAULT_ENEMY_LEVEL_CONFIG.ranges.pirate },
        assault: { ...DEFAULT_ENEMY_LEVEL_CONFIG.ranges.assault },
        defend: { ...DEFAULT_ENEMY_LEVEL_CONFIG.ranges.defend },
        boss: { ...base.ranges.boss },
      },
      rangesV2Applied: true,
    },
  };
}

export function sanitizeVoiceV2Applied(raw: unknown): boolean {
  return raw === true;
}

export function applyVoiceV2Migration(adminConfig: AdminConfig): AdminConfig {
  if (adminConfig.voiceV2Applied === true) {
    return adminConfig;
  }
  const cur = sanitizeVoiceConfig(adminConfig.voice);
  return {
    ...adminConfig,
    voice: isVoiceConfigEqualToOldDefaults(cur) ? cloneVoiceConfig() : cur,
    voiceV2Applied: true,
  };
}

export function sanitizeSupplyPassiveV2Applied(raw: unknown): boolean {
  return raw === true;
}

export function applySupplyPassiveV2Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.supplyPassiveV2Applied === true) {
    return adminConfig;
  }
  const baseLife = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const isOldSupplyDefaults =
    baseLife.supply.passiveLevel === 50 &&
    baseLife.supply.passiveRefillPerDay === 1;
  if (!isOldSupplyDefaults) {
    return {
      ...adminConfig,
      supplyPassiveV2Applied: true,
    };
  }
  return {
    ...adminConfig,
    baseLife: {
      ...baseLife,
      supply: {
        ...baseLife.supply,
        passiveLevel: DEFAULT_BASE_LIFE_CONFIG.supply.passiveLevel ?? 40,
        passiveRefillPerDay:
          DEFAULT_BASE_LIFE_CONFIG.supply.passiveRefillPerDay ?? 2,
      },
    },
    supplyPassiveV2Applied: true,
  };
}

export function sanitizePoliciesV2Applied(raw: unknown): boolean {
  return raw === true;
}

const OLD_NATIONAL_SUPPORT_VI = 'Hỗ trợ quốc gia';
const OLD_NATIONAL_SUPPORT_EN = 'National support';
const NEW_NATIONAL_SUPPORT_VI = 'Trợ cấp quốc gia';
const NEW_NATIONAL_SUPPORT_EN = 'National subsidy';

export function applyPoliciesV2Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.policiesV2Applied === true) {
    return adminConfig;
  }
  const nation = sanitizeNationConfig(adminConfig.nation);
  const defPolicies = DEFAULT_NATION_CONFIG.policies;
  const defById = new Map(defPolicies.list.map((p) => [p.id, p]));

  const existingById = new Map(nation.policies.list.map((p) => [p.id, p]));
  const migratedExisting = nation.policies.list.map((row) => {
    const defRow = defById.get(row.id);
    let effects = row.effects.map((e) => ({ key: e.key, value: e.value }));
    if (row.id === 'tang_cuong_tuan_tra') {
      effects = effects.filter(
        (e) =>
          e.key !== 'securityDeltaPerUpdate' &&
          e.key !== 'presencePct' &&
          e.key !== 'pirateUnansweredPct'
      );
    }
    if (defRow) {
      const existingKeys = new Set(effects.map((e) => e.key));
      for (const defEff of defRow.effects) {
        if (!existingKeys.has(defEff.key)) {
          effects.push({ key: defEff.key, value: defEff.value });
          existingKeys.add(defEff.key);
        }
      }
    }
    return {
      ...row,
      group: row.group ?? defRow?.group ?? 'domestic',
      conflictsWith:
        Array.isArray(row.conflictsWith) && row.conflictsWith.length > 0
          ? [...row.conflictsWith]
          : [...(defRow?.conflictsWith ?? [])],
      ...(row.downsideVi !== undefined
        ? { downsideVi: row.downsideVi }
        : defRow?.downsideVi !== undefined
          ? { downsideVi: defRow.downsideVi }
          : {}),
      ...(row.downsideEn !== undefined
        ? { downsideEn: row.downsideEn }
        : defRow?.downsideEn !== undefined
          ? { downsideEn: defRow.downsideEn }
          : {}),
      ...(row.fleetPosture !== undefined
        ? { fleetPosture: row.fleetPosture }
        : defRow?.fleetPosture !== undefined
          ? { fleetPosture: defRow.fleetPosture }
          : {}),
      effects,
    };
  });

  const missingDefaults = defPolicies.list
    .filter((defRow) => !existingById.has(defRow.id))
    .map((p) => ({
      ...p,
      conflictsWith: [...(p.conflictsWith ?? [])],
      effects: p.effects.map((e) => ({ key: e.key, value: e.value })),
    }));

  const nextList = [...missingDefaults, ...migratedExisting];
  const postureSlots =
    nation.policies.postureSlots > 0
      ? nation.policies.postureSlots
      : defPolicies.postureSlots;
  const domesticSlots =
    nation.policies.domesticSlots > 0
      ? nation.policies.domesticSlots
      : defPolicies.domesticSlots;

  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const nextEvents = baseEvents.map((ev) => {
    if (ev.id !== SYS_EVENT_NATIONAL_SUPPORT_ID) return ev;
    const renameVi = ev.nameVi === OLD_NATIONAL_SUPPORT_VI;
    const renameEn = ev.nameEn === OLD_NATIONAL_SUPPORT_EN;
    if (!renameVi && !renameEn) return ev;
    return {
      ...ev,
      ...(renameVi ? { nameVi: NEW_NATIONAL_SUPPORT_VI } : {}),
      ...(renameEn ? { nameEn: NEW_NATIONAL_SUPPORT_EN } : {}),
    };
  });

  return {
    ...adminConfig,
    events: nextEvents,
    nation: {
      ...nation,
      policies: {
        ...nation.policies,
        postureSlots,
        domesticSlots,
        slots: postureSlots + domesticSlots,
        autoOffensiveAvgPct:
          nation.policies.autoOffensiveAvgPct ??
          defPolicies.autoOffensiveAvgPct ??
          50,
        list: nextList,
      },
    },
    policiesV2Applied: true,
  };
}

export function sanitizeMerchantEventsV1(raw: unknown): boolean {
  return raw === true;
}

export function sanitizeGalacticFederationEventV1(raw: unknown): boolean {
  return raw === true;
}

export function applyEvents3V1Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.events3V1 === true) {
    return adminConfig;
  }
  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const existingIds = new Set(baseEvents.map((ev) => ev.id));
  const nextEvents = [...baseEvents];
  for (const tpl of SYS_EVENT_TEMPLATES) {
    if (existingIds.has(tpl.id)) continue;
    nextEvents.push(cloneGameEvent(tpl));
  }
  return {
    ...adminConfig,
    events: nextEvents,
    eventScales: sanitizeEventScales(adminConfig.eventScales),
    eventSystem: sanitizeEventSystemConfig(adminConfig.eventSystem),
    events3V1: true,
  };
}

export function applyMerchantEventsV1Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.merchantEventsV1 === true) {
    return adminConfig;
  }
  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const existingIds = new Set(baseEvents.map((ev) => ev.id));
  const nextEvents = [...baseEvents];
  for (const sysId of [
    SYS_EVENT_INTEL_FESTIVAL_ID,
    SYS_EVENT_SCOUT_CONTEST_ID,
  ]) {
    if (existingIds.has(sysId)) continue;
    const tpl = SYS_EVENT_TEMPLATES.find((ev) => ev.id === sysId);
    if (tpl) {
      nextEvents.push({
        ...cloneGameEvent(tpl),
        enabled: true,
      });
    }
  }
  return {
    ...adminConfig,
    events: nextEvents,
    merchantEventsV1: true,
  };
}

export function applyGalacticFederationEventV1Migration(
  adminConfig: AdminConfig,
  worldDay: number = 0
): AdminConfig {
  if (adminConfig.galacticFederationEventV1 === true) {
    return adminConfig;
  }
  const baseEvents = sanitizeGameEvents(adminConfig.events);
  const hasEvent = baseEvents.some(
    (ev) => ev.id === SYS_EVENT_GALACTIC_FEDERATION_ID
  );
  const nextEvents = [...baseEvents];
  if (!hasEvent) {
    const tpl = SYS_EVENT_TEMPLATES.find(
      (ev) => ev.id === SYS_EVENT_GALACTIC_FEDERATION_ID
    );
    if (tpl) {
      const safeDay =
        typeof worldDay === 'number' && Number.isFinite(worldDay)
          ? Math.max(0, Math.floor(worldDay))
          : 0;
      nextEvents.push({
        ...cloneGameEvent(tpl),
        enabled: true,
        anchorWorldDay: safeDay,
      });
    }
  }
  return {
    ...adminConfig,
    events: nextEvents,
    galacticFederationEventV1: true,
  };
}

export function applyBannerDefaultsV1Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.bannerDefaultsV1 === true) {
    return adminConfig;
  }
  const cur = sanitizeNoticeDurationSec(adminConfig.noticeDurationSec);
  return {
    ...adminConfig,
    noticeDurationSec:
      cur === OLD_DEFAULT_NOTICE_DURATION_SEC
        ? DEFAULT_NOTICE_DURATION_SEC
        : cur,
    ui: sanitizeAdminUiConfig(adminConfig.ui),
    bannerDefaultsV1: true,
  };
}

export function applyIntelBagMigration(
  adminConfig: AdminConfig,
  rawPrestage?: unknown
): AdminConfig {
  if (adminConfig.intelBagMigrated === true) {
    return adminConfig;
  }
  const baseNation = sanitizeNationConfig(adminConfig.nation);
  const srcPrestage =
    rawPrestage && typeof rawPrestage === 'object' && !Array.isArray(rawPrestage)
      ? (rawPrestage as Record<string, unknown>)
      : adminConfig.prestage && typeof adminConfig.prestage === 'object'
        ? (adminConfig.prestage as unknown as Record<string, unknown>)
        : {};

  const parseOldLevel = (rawVal: unknown): number | undefined => {
    const n = Number(rawVal);
    return Number.isFinite(n) ? Math.round(n) : undefined;
  };
  const hintVal = parseOldLevel(srcPrestage.enemyBagHintLevel);
  const countVal = parseOldLevel(srcPrestage.enemyBagCountLevel);

  const curRows = baseNation.intelFeatures ?? [];
  const nextRows = curRows.map((row) => {
    if (row.key === 'bagRecovery' && hintVal !== undefined) {
      if (hintVal >= 4) {
        return { ...row, enabled: false };
      }
      return {
        ...row,
        minLevel: Math.max(1, Math.min(3, hintVal)) as 1 | 2 | 3,
        enabled: true,
      };
    }
    if (row.key === 'bagFull' && countVal !== undefined) {
      if (countVal >= 4) {
        return { ...row, enabled: false };
      }
      return {
        ...row,
        minLevel: Math.max(1, Math.min(3, countVal)) as 1 | 2 | 3,
        enabled: true,
      };
    }
    return row;
  });

  return {
    ...adminConfig,
    nation: {
      ...baseNation,
      intelFeatures: nextRows,
    },
    intelBagMigrated: true,
  };
}

export function applyIntelDefaultsV2Migration(
  adminConfig: AdminConfig
): AdminConfig {
  if (adminConfig.nation?.intelDefaultsV2 === true) {
    return adminConfig;
  }
  const upgradedNation = sanitizeNationConfig(adminConfig.nation);
  return {
    ...adminConfig,
    nation: upgradedNation,
  };
}

export function applyDefaultAutoSuppliesOnToPilot(
  pilot: PilotAccount
): PilotAccount {
  if (!pilot?.gears || typeof pilot.gears !== 'object') return pilot;
  let changed = false;
  const nextGears = { ...pilot.gears };
  for (const cls of MECH_CLASS_LIST) {
    const gear = nextGears[cls.id];
    if (!gear?.tactics?.simple) continue;
    const curAuto = sanitizeAutoSuppliesConfig(gear.tactics.simple.autoSupplies);
    if (!curAuto.enabled) {
      nextGears[cls.id] = {
        ...gear,
        tactics: {
          ...gear.tactics,
          simple: {
            ...gear.tactics.simple,
            autoSupplies: {
              ...curAuto,
              enabled: true,
            },
          },
        },
      };
      changed = true;
    }
  }
  return changed ? { ...pilot, gears: nextGears } : pilot;
}

export function cloneAdminConfig(
  cfg: AdminConfig = createDefaultAdminConfig()
): AdminConfig {
  return {
    ...cfg,
    enrage: cfg.enrage ? cloneEnrageConfig(cfg.enrage) : undefined,
    battleRewards: cfg.battleRewards
      ? cloneBattleRewardsConfig(cfg.battleRewards)
      : undefined,
    battlePenalty: cfg.battlePenalty
      ? cloneBattlePenaltyConfig(cfg.battlePenalty)
      : undefined,
    vouchers: cfg.vouchers ? cloneVoucherConfig(cfg.vouchers) : undefined,
    formation: cloneFormationConfig(cfg.formation),
    autoEquip: cfg.autoEquip ? cloneAutoEquipConfig(cfg.autoEquip) : undefined,
    starterSet: cfg.starterSet ? cloneStarterSetConfig(cfg.starterSet) : undefined,
    crateShop: cfg.crateShop ? cloneCrateShopConfig(cfg.crateShop) : undefined,
    events: Array.isArray(cfg.events) ? cfg.events.map(cloneGameEvent) : undefined,
    threat: cfg.threat ? cloneThreatConfig(cfg.threat) : undefined,
    baseLife: cfg.baseLife ? cloneBaseLifeConfig(cfg.baseLife) : undefined,
    nation: cfg.nation ? cloneNationConfig(cfg.nation) : undefined,
    raids: cfg.raids ? cloneRaidsConfig(cfg.raids) : undefined,
    raidRewards: cfg.raidRewards
      ? cloneRaidRewardsConfig(cfg.raidRewards)
      : undefined,
    ui: sanitizeAdminUiConfig(cfg.ui),
    bannerDefaultsV1: sanitizeBannerDefaultsV1(cfg.bannerDefaultsV1),
    switchesOnV1: sanitizeSwitchesOnV1(cfg.switchesOnV1),
    skillMaxV30: sanitizeSkillMaxV30(cfg.skillMaxV30),
    intelBagMigrated: sanitizeIntelBagMigrated(cfg.intelBagMigrated),
    eventsMonthV1: sanitizeEventsMonthV1(cfg.eventsMonthV1),
    merchantEventsV1: sanitizeMerchantEventsV1(cfg.merchantEventsV1),
    galacticFederationEventV1: sanitizeGalacticFederationEventV1(
      cfg.galacticFederationEventV1
    ),
    wpWeekMonthsV1: sanitizeWpWeekMonthsV1(cfg.wpWeekMonthsV1),
  };
}

export function createFreshCampaignState(
  name = 'Vance',
  starterClassId: MechClassId = 'striker',
  rng: () => number = Math.random,
  starterConfig?: StarterSetConfig,
  starterEventConfig?: AdminConfig['starterEvent'],
  voucherConfig?: AdminConfig['vouchers'],
  crateShopConfig?: CrateShopConfig | null,
  nationConfig?: NationConfig | null
): PersistedCampaignState {
  const adminConfig = createDefaultAdminConfig();
  if (starterConfig) {
    adminConfig.starterSet = sanitizeStarterSetConfig(starterConfig);
  }
  if (voucherConfig) {
    adminConfig.vouchers = sanitizeVoucherConfig(voucherConfig);
  }
  if (starterEventConfig) {
    adminConfig.starterEvent = sanitizeStarterEventConfig(
      starterEventConfig,
      adminConfig.vouchers
    );
  }
  if (crateShopConfig) {
    adminConfig.crateShop = sanitizeCrateShopConfig(crateShopConfig);
  }
  if (nationConfig) {
    adminConfig.nation = sanitizeNationConfig(nationConfig);
  }
  const initCfg = sanitizeNationInitConfig(adminConfig.nation?.init);
  const defaultPilot = createDefaultPilotAccount(name, starterClassId, []);
  const activeMap = getActiveMap();
  const basePilot: PilotAccount = {
    ...defaultPilot,
    consumables: [],
    vouchers: {},
    activeEnchantBonusPct: 0,
    popFixV1Applied: true,
    fleets: createInitialPilotFleets(
      { baseStates: defaultPilot.baseStates },
      adminConfig.fleets,
      rng
    ),
    ...(initCfg.enabled
      ? {
          nationFund: initCfg.nationCr,
          nationWp: initCfg.nationWp,
          nationInitApplied: true,
          enemyFaction: {
            ...initEnemyFactionState({
              seed: activeMap.worldSeed ?? activeMap.mapId,
              baseStates: defaultPilot.baseStates,
              nationCfg: adminConfig.nation,
              customName: activeMap.enemyFactionName,
              month: 1,
            }),
            fundCr: initCfg.nationCr,
            fundWp: initCfg.nationWp,
          },
        }
      : {}),
  };
  const basePilotWithEscort = ensureCommanderEscortInit(
    basePilot,
    adminConfig.fleets
  );
  const pilotWithStartingAdmirals = ensureStartingFleetAdmirals(
    basePilotWithEscort,
    adminConfig,
    rng
  );
  const { pilot: withStarterGear } = grantStarterSetToGear(
    pilotWithStartingAdmirals,
    starterClassId,
    adminConfig.starterSet ?? DEFAULT_STARTER_SET_CONFIG,
    rng
  );
  const { pilot } = grantStarterEventPack(
    withStarterGear,
    adminConfig.starterEvent ?? DEFAULT_STARTER_EVENT_CONFIG,
    starterClassId,
    { voucherCfgOrAdmin: adminConfig }
  );
  const freshSupplyShopStock = generateSupplyShopStock(
    1,
    adminConfig,
    SUPPLY_TEMPLATES,
    rng
  );
  const freshSupplyShopStockWp = generateSupplyShopStockWp(
    1,
    adminConfig,
    freshSupplyShopStock.length,
    SUPPLY_TEMPLATES,
    rng
  );
  const freshCardStocks = rollCardShopStocks(
    pilot.ownedOpeningCards,
    adminConfig,
    rng
  );
  return {
    pilot,
    shopStock: generateCategorizedShopStock(
      1,
      buildShopOptionsFromState(pilot, adminConfig),
      rng
    ),
    supplyShopStock: freshSupplyShopStock,
    supplyShopStockWp: freshSupplyShopStockWp,
    voucherShopStockWp: rollVoucherShopStockWp(adminConfig.vouchers, rng),
    valueCardStockCredit: rollValueCardStock('credit', adminConfig, adminConfig, rng),
    valueCardStockWp: rollValueCardStock('wp', adminConfig, adminConfig, rng),
    cardShopStockWp: freshCardStocks.cardShopStockWp,
    cardChestStockWp: freshCardStocks.cardChestStockWp,
    crateShopStockWp: rollCrateShopStockWp(adminConfig.crateShop, rng),
    crateShopStockCredit: rollCrateShopStockCredit(adminConfig.crateShop, rng),
    blackMarketOffer: rollBlackMarketMedalOffer(adminConfig, rng),
    supplyShopRefresh: { used: 0 },
    wpMarketOffers: generateWpMarketOffers(
      { shipyardBonus: hasOperationalShipyard(pilot), adminConfig },
      rng
    ),
    battlesUntilRestock: SHOP_STOCK_CONFIG.restockEveryNBattles,
    inventoryFilterState: getDefaultInventoryFilterState(),
    quickSellConfig: { ...DEFAULT_QUICK_SELL_CONFIG },
    selectedSectorId: getDefaultSelectedNodeId(),
    hasSaveData: false,
    muted: true,
    battleSpeed: 1,
    skipAnimations: false,
    battleViewMode: null,
    language: 'vi',
    adminConfig,
  };
}

function sanitizeGearSkills(
  classId: MechClassId,
  rawSkillLevels: unknown,
  rawEquippedBar: unknown,
  rawEquippedPassives?: unknown,
  gearLevel: number = 1,
  passiveSlotsCfg?: AdminConfig['passiveSlots'],
  forceBackfillPassives: boolean = false,
  skillMods?: AdminConfig['skillMods']
): {
  skillLevels: Record<string, number>;
  equippedSkillBar: string[];
  equippedPassives: string[];
} {
  const cleanLevels: Record<string, number> = {};

  if (rawSkillLevels && typeof rawSkillLevels === 'object') {
    for (const [rawId, rawLv] of Object.entries(
      rawSkillLevels as Record<string, unknown>
    )) {
      const mappedId = LEGACY_SKILL_ID_MAP[rawId] ?? rawId;
      const isModId = mappedId.startsWith('mod_');
      const skill = getSkillById(mappedId, skillMods);
      if (!skill && !isModId) continue;
      // Strictly strip any cross-class skill when definition is active!
      if (skill && !isSkillAllowedForClass(skill, classId)) continue;
      // Sanity clamp 1..MAX_SKILL_MAX_LEVEL only; never lower stored levels when admin cap drops.
      const lv = Math.max(
        1,
        Math.min(MAX_SKILL_MAX_LEVEL, Math.floor(Number(rawLv) || 1))
      );
      cleanLevels[mappedId] = Math.max(cleanLevels[mappedId] ?? 0, lv);
    }
  }

  // Ensure starter skills for this class are always learned at >= Lv 1
  for (const starterId of CLASS_STARTER_SKILLS[classId]) {
    if (!cleanLevels[starterId]) {
      cleanLevels[starterId] = 1;
    }
  }

  const cleanBar: string[] = [];
  if (Array.isArray(rawEquippedBar)) {
    for (const rawId of rawEquippedBar) {
      if (typeof rawId !== 'string') continue;
      const mappedId = LEGACY_SKILL_ID_MAP[rawId] ?? rawId;
      const isModId = mappedId.startsWith('mod_');
      const skill = getSkillById(mappedId, skillMods);
      if (
        ((skill &&
          skill.category !== 'passive' &&
          isSkillAllowedForClass(skill, classId)) ||
          (!skill && isModId)) &&
        (cleanLevels[mappedId] ?? 0) >= 1 &&
        !cleanBar.includes(mappedId) &&
        cleanBar.length < MAX_ACTIVE_SKILL_BAR
      ) {
        cleanBar.push(mappedId);
      }
    }
  }

  if (cleanBar.length === 0) {
    for (const starterId of CLASS_STARTER_SKILLS[classId]) {
      const sk = getSkillById(starterId, skillMods);
      if (sk && sk.category !== 'passive' && cleanBar.length < MAX_ACTIVE_SKILL_BAR) {
        cleanBar.push(starterId);
      }
    }
  }

  const cleanPassives: string[] = [];
  if (!forceBackfillPassives && Array.isArray(rawEquippedPassives)) {
    for (const rawId of rawEquippedPassives) {
      if (typeof rawId !== 'string') continue;
      const mappedId = LEGACY_SKILL_ID_MAP[rawId] ?? rawId;
      const isModId = mappedId.startsWith('mod_');
      const skill = getSkillById(mappedId, skillMods);
      if (
        ((skill &&
          skill.category === 'passive' &&
          isSkillAllowedForClass(skill, classId)) ||
          (!skill && isModId)) &&
        (cleanLevels[mappedId] ?? 0) >= 1 &&
        !cleanPassives.includes(mappedId)
      ) {
        cleanPassives.push(mappedId);
      }
    }
  } else {
    const unlockedCap = getUnlockedPassiveSlots(gearLevel, passiveSlotsCfg);
    for (const skill of SKILLS_LIST) {
      if (cleanPassives.length >= unlockedCap) break;
      if (
        skill.category === 'passive' &&
        isSkillAllowedForClass(skill, classId) &&
        (cleanLevels[skill.id] ?? 0) >= 1 &&
        !cleanPassives.includes(skill.id)
      ) {
        cleanPassives.push(skill.id);
      }
    }
  }

  return {
    skillLevels: cleanLevels,
    equippedSkillBar: cleanBar,
    equippedPassives: cleanPassives,
  };
}

function convertLegacyItemInstance(
  raw: unknown,
  rng: () => number,
  itemLevels: ItemLevelsConfig = DEFAULT_ITEM_LEVELS_CONFIG
): ItemInstance | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (
    typeof obj.instanceId === 'string' &&
    typeof obj.templateId === 'string' &&
    getItemTemplate(obj.templateId) &&
    obj.rolledBaseStats &&
    typeof obj.rolledBaseStats === 'object'
  ) {
    const tpl = getItemTemplate(obj.templateId)!;
    const isStarter = Boolean(obj.isStarter);
    const tier = Math.max(1, Math.min(4, Number(obj.tier) || tpl.tier));
    const kind = getItemLevelKind(tpl.slot);
    const syncedRequiredLevel = itemLevels.kinds[kind].enabled
      ? getTierRequiredLevel(kind, tier, itemLevels)
      : Math.max(1, Number(obj.requiredLevel) || tpl.requiredLevel);
    const modTpl = tpl.slot === 'module' ? getModuleTemplateById(tpl.id) : undefined;
    const isStatModule = modTpl
      ? modTpl.family === 'stat'
      : tpl.slot === 'module' && tpl.primaryRange[1] > 0;
    const rolledBaseStats: ItemInstance['rolledBaseStats'] =
      tpl.slot === 'module'
        ? isStatModule
          ? ({ [tpl.primaryStat]: tpl.primaryRange[0] } as ItemInstance['rolledBaseStats'])
          : {}
        : (obj.rolledBaseStats as ItemInstance['rolledBaseStats']);
    return {
      instanceId: obj.instanceId,
      templateId: tpl.id,
      slot: tpl.slot,
      tier,
      requiredLevel: syncedRequiredLevel,
      classRestriction: tpl.classRestriction,
      rarity:
        obj.rarity === 'common' ||
        obj.rarity === 'uncommon' ||
        obj.rarity === 'rare' ||
        obj.rarity === 'epic' ||
        obj.rarity === 'legendary'
          ? obj.rarity
          : 'common',
      rolledBaseStats,
      affixes: Array.isArray(obj.affixes) ? obj.affixes : [],
      suffixId: typeof obj.suffixId === 'string' ? obj.suffixId : null,
      rollQuality: Math.max(1, Math.min(100, Number(obj.rollQuality) || 50)),
      price: isStarter
        ? Math.max(1, Number(obj.price) || 12)
        : Math.max(60, Number(obj.price) || tpl.basePrice),
      enchantLevel: Math.max(
        0,
        Math.min(BALANCE_CONFIG.enchantMaxLevel, Number(obj.enchantLevel) || 0)
      ),
      specialTraits: tpl.specialTraits ? { ...tpl.specialTraits } : undefined,
      isStarter,
      registryTag:
        typeof obj.registryTag === 'string' && obj.registryTag.trim().length > 0
          ? obj.registryTag
          : (tpl.registryTag ?? BUILTIN_ITEM_REGISTRY_TAG),
      locked: Boolean(obj.locked),
      favorited: Boolean(obj.favorited),
      isNew: Boolean(obj.isNew),
      obtainedAt:
        typeof obj.obtainedAt === 'number' && Number.isFinite(obj.obtainedAt)
          ? obj.obtainedAt
          : Date.now(),
    };
  }

  if (typeof obj.itemId === 'string') {
    const mappedTemplateId =
      LEGACY_ITEM_ID_TO_TEMPLATE[obj.itemId] ?? ITEM_TEMPLATES[0].id;
    const generated = generateItemInstance(
      {
        templateId: mappedTemplateId,
        rarity: 'rare',
        enchantLevel: Math.max(
          0,
          Math.min(BALANCE_CONFIG.enchantMaxLevel, Number(obj.enchantLevel) || 0)
        ),
        itemLevels,
      },
      rng
    );
    if (typeof obj.instanceId === 'string' && obj.instanceId.length > 0) {
      generated.instanceId = obj.instanceId;
    }
    return generated;
  }

  return null;
}

export function migrateV14ToV15(
  state: PersistedCampaignState,
  raw: Record<string, unknown>,
  rng: () => number = Math.random
): PersistedCampaignState {
  const rawAdmin =
    raw.adminConfig && typeof raw.adminConfig === 'object'
      ? (raw.adminConfig as Record<string, unknown>)
      : {};
  const nextVouchersCfg = sanitizeVoucherConfig(
    rawAdmin.vouchers ?? state.adminConfig.vouchers
  );
  const rawPilot =
    raw.pilot && typeof raw.pilot === 'object'
      ? (raw.pilot as Record<string, unknown>)
      : {};
  const nextOwnedVouchers = sanitizeOwnedVouchers(
    rawPilot.vouchers ?? state.pilot.vouchers,
    nextVouchersCfg
  );
  const sanitizedVoucherStock = Array.isArray(raw.voucherShopStockWp)
    ? sanitizeVoucherShopStockWp(raw.voucherShopStockWp, nextVouchersCfg)
    : [];
  const nextVoucherStock =
    sanitizedVoucherStock.length > 0
      ? sanitizedVoucherStock
      : rollVoucherShopStockWp(nextVouchersCfg, rng);
  return {
    ...state,
    pilot: {
      ...state.pilot,
      vouchers: nextOwnedVouchers,
    },
    voucherShopStockWp: nextVoucherStock,
    adminConfig: {
      ...state.adminConfig,
      vouchers: nextVouchersCfg,
    },
  };
}

export function migrateV15ToV16(
  state: PersistedCampaignState,
  raw: Record<string, unknown>
): PersistedCampaignState {
  const rawAdmin =
    raw.adminConfig && typeof raw.adminConfig === 'object'
      ? (raw.adminConfig as Record<string, unknown>)
      : {};
  const rawPilot =
    raw.pilot && typeof raw.pilot === 'object'
      ? (raw.pilot as Record<string, unknown>)
      : {};
  const nextEvents = sanitizeGameEvents(
    rawAdmin.events !== undefined ? rawAdmin.events : state.adminConfig.events
  );
  const nextEventCaps = sanitizeEventCaps(
    rawAdmin.eventCaps !== undefined
      ? rawAdmin.eventCaps
      : state.adminConfig.eventCaps
  );
  const nextEventTimezone = sanitizeEventTimezone(
    rawAdmin.eventTimezone !== undefined
      ? rawAdmin.eventTimezone
      : state.adminConfig.eventTimezone
  );
  const nextEventState = sanitizePilotEventState(
    rawPilot.eventState !== undefined
      ? rawPilot.eventState
      : state.pilot.eventState
  );
  const nextAdminWithEvents = applyGalacticFederationEventV1Migration(
    applyEvents3V1Migration(
      applyMerchantEventsV1Migration(
        applyBannerDefaultsV1Migration(
          applyEventsMonthV1Migration(
            applyIntelDefaultsV2Migration(
              applyIntelBagMigration(
                applyDefaultSkillMaxV30(
                  applyDefaultSwitchesOn({
                    ...state.adminConfig,
                    events: nextEvents,
                    eventCaps: nextEventCaps,
                    eventTimezone: nextEventTimezone,
                    eventScales: sanitizeEventScales(
                      rawAdmin.eventScales !== undefined
                        ? rawAdmin.eventScales
                        : state.adminConfig.eventScales
                    ),
                    eventSystem: sanitizeEventSystemConfig(
                      rawAdmin.eventSystem !== undefined
                        ? rawAdmin.eventSystem
                        : state.adminConfig.eventSystem
                    ),
                    events3V1:
                      rawAdmin.events3V1 === true || state.adminConfig.events3V1 === true,
                    ui: sanitizeAdminUiConfig(rawAdmin.ui),
                    bannerDefaultsV1: sanitizeBannerDefaultsV1(
                      rawAdmin.bannerDefaultsV1
                    ),
                    switchesOnV1: sanitizeSwitchesOnV1(rawAdmin.switchesOnV1),
                    skillMaxV30: sanitizeSkillMaxV30(rawAdmin.skillMaxV30),
                    intelBagMigrated: sanitizeIntelBagMigrated(rawAdmin.intelBagMigrated),
                    eventsMonthV1: sanitizeEventsMonthV1(rawAdmin.eventsMonthV1),
                    merchantEventsV1: sanitizeMerchantEventsV1(
                      rawAdmin.merchantEventsV1
                    ),
                    galacticFederationEventV1: sanitizeGalacticFederationEventV1(
                      rawAdmin.galacticFederationEventV1
                    ),
                    wpWeekMonthsV1: sanitizeWpWeekMonthsV1(
                      rawAdmin.wpWeekMonthsV1
                    ),
                  })
                ),
                rawAdmin.prestage
              )
            )
          )
        )
      )
    ),
    state.pilot?.worldClock?.worldDay ?? 0
  );
  const nextEventInstances = sanitizeEventInstances(
    rawPilot.eventInstances !== undefined
      ? rawPilot.eventInstances
      : state.pilot.eventInstances
  );
  const nextEventCooldowns = sanitizeEventCooldowns(
    rawPilot.eventCooldowns !== undefined
      ? rawPilot.eventCooldowns
      : state.pilot.eventCooldowns
  );
  const nextEventMonthlyLosses = sanitizeEventMonthlyLosses(
    rawPilot.eventMonthlyLosses !== undefined
      ? rawPilot.eventMonthlyLosses
      : state.pilot.eventMonthlyLosses
  );
  return {
    ...state,
    pilot: {
      ...state.pilot,
      eventState: nextEventState,
      ...(nextEventInstances !== undefined ? { eventInstances: nextEventInstances } : {}),
      ...(nextEventCooldowns !== undefined ? { eventCooldowns: nextEventCooldowns } : {}),
      ...(nextEventMonthlyLosses !== undefined
        ? { eventMonthlyLosses: nextEventMonthlyLosses }
        : {}),
    },
    adminConfig: nextAdminWithEvents,
  };
}

export interface SanitizeAdminConfigOptions {
  saveVersion?: number;
  applyLegacyMigrations?: boolean;
  sanitizedMapPack?: AdminConfig['mapPack'];
  worldDay?: number;
}

/**
 * Sanitizes a partial or full AdminConfig using every existing field sanitizer.
 * When `applyLegacyMigrations` is true (used by `migrateSaveData`), also executes
 * one-shot legacy save upgrade transforms on older saves.
 */
export function sanitizeAdminConfig(
  rawAdmin: Partial<AdminConfig> = {},
  options: SanitizeAdminConfigOptions = {}
): AdminConfig {
  const defAdmin = createDefaultAdminConfig();
  const version = options.saveVersion ?? CURRENT_SAVE_VERSION;
  const applyLegacyMigrations = options.applyLegacyMigrations === true;
  const sanitizedMapPack =
    'sanitizedMapPack' in options
      ? options.sanitizedMapPack ?? null
      : sanitizeMapPack(rawAdmin.mapPack);

  const maxUnitsPerSide = sanitizeMaxUnitsPerSide(rawAdmin.maxUnitsPerSide);
  const safeMinStock = Math.max(
    1,
    Math.min(10, Math.floor(Number(rawAdmin.shopMinStock) || defAdmin.shopMinStock))
  );
  const safeMaxStock = Math.max(
    safeMinStock,
    Math.min(10, Math.floor(Number(rawAdmin.shopMaxStock) || defAdmin.shopMaxStock))
  );
  const rawWeights = rawAdmin.shopRarityWeights;
  const hadSwitchesOnV1 =
    !applyLegacyMigrations && rawAdmin.switchesOnV1 === undefined
      ? defAdmin.switchesOnV1
      : sanitizeSwitchesOnV1(rawAdmin.switchesOnV1);
  const hadSkillMaxV30 =
    !applyLegacyMigrations && rawAdmin.skillMaxV30 === undefined
      ? defAdmin.skillMaxV30
      : sanitizeSkillMaxV30(rawAdmin.skillMaxV30);
  const sanitizedStatusDisplay = sanitizeStatusDisplayDefaults(
    rawAdmin.statusDisplayDefaults
  );

  const rawBuiltAdminConfig: AdminConfig = {
    godMode: Boolean(rawAdmin.godMode),
    oneHitKills: Boolean(rawAdmin.oneHitKills),
    alwaysWin: Boolean(rawAdmin.alwaysWin),
    rewardMultiplier:
      typeof rawAdmin.rewardMultiplier === 'number' &&
      rawAdmin.rewardMultiplier > 0
        ? rawAdmin.rewardMultiplier
        : BALANCE_CONFIG.rewardMultDefault,
    rewardSoftCapUnits: sanitizeRewardSoftCapUnits(rawAdmin.rewardSoftCapUnits),
    maxUnitsPerSide,
    battleSizeOverride: sanitizeBattleSizeOverride(
      rawAdmin.battleSizeOverride,
      maxUnitsPerSide
    ),
    sectorSizeRanges: sanitizeSectorSizeRanges(
      rawAdmin.sectorSizeRanges,
      maxUnitsPerSide
    ),
    softEnrageEnabled:
      typeof rawAdmin.softEnrageEnabled === 'boolean'
        ? rawAdmin.softEnrageEnabled
        : true,
    enrage: sanitizeEnrageConfig(rawAdmin.enrage, defAdmin.enrage),
    forceBoss: Boolean(rawAdmin.forceBoss),
    battleLevelOffsetOverride:
      typeof rawAdmin.battleLevelOffsetOverride === 'number' &&
      Number.isFinite(rawAdmin.battleLevelOffsetOverride)
        ? Math.floor(rawAdmin.battleLevelOffsetOverride)
        : null,
    maxLevel: sanitizeMaxLevel(rawAdmin.maxLevel),
    shopMinStock: safeMinStock,
    shopMaxStock: safeMaxStock,
    shopRarityWeights:
      rawWeights && typeof rawWeights === 'object'
        ? rawWeights.uncommon === undefined &&
          Number(rawWeights.common) === 45 &&
          Number(rawWeights.rare) === 35 &&
          Number(rawWeights.epic) === 15 &&
          Number(rawWeights.legendary) === 5
          ? { ...defAdmin.shopRarityWeights }
          : {
              common: Math.max(0, Number(rawWeights.common) || 0),
              uncommon:
                rawWeights.uncommon !== undefined
                  ? Math.max(0, Number(rawWeights.uncommon) || 0)
                  : defAdmin.shopRarityWeights.uncommon,
              rare: Math.max(0, Number(rawWeights.rare) || 0),
              epic: Math.max(0, Number(rawWeights.epic) || 0),
              legendary: Math.max(0, Number(rawWeights.legendary) || 0),
            }
        : { ...defAdmin.shopRarityWeights },
    shopPriceMultiplier:
      typeof rawAdmin.shopPriceMultiplier === 'number' &&
      rawAdmin.shopPriceMultiplier > 0
        ? rawAdmin.shopPriceMultiplier
        : 1.0,
    wpRefresh: sanitizeWpShopRefreshConfig(rawAdmin.wpRefresh),
    formation: sanitizeFormationConfig(rawAdmin as Record<string, unknown>),
    autoEquip: sanitizeAutoEquipConfig(rawAdmin.autoEquip),
    starterSet: sanitizeStarterSetConfig(rawAdmin.starterSet),
    iconCatalogMods: Array.isArray(rawAdmin.iconCatalogMods)
      ? rawAdmin.iconCatalogMods
      : [],
    ...(applyLegacyMigrations || sanitizedStatusDisplay !== undefined
      ? { statusDisplayDefaults: sanitizedStatusDisplay }
      : {}),
    cardPopupStaggerMs: sanitizeCardPopupStaggerMs(rawAdmin.cardPopupStaggerMs),
    cardPopupFlightMs: sanitizeCardPopupFlightMs(rawAdmin.cardPopupFlightMs),
    cardPopupMaxConcurrent: sanitizeCardPopupMaxConcurrent(
      rawAdmin.cardPopupMaxConcurrent
    ),
    cardPopupZoneWidthPct: sanitizeCardPopupZoneWidthPct(
      rawAdmin.cardPopupZoneWidthPct
    ),
    cardPopupZoneHeightPct: sanitizeCardPopupZoneHeightPct(
      rawAdmin.cardPopupZoneHeightPct
    ),
    cardPopupStartScalePct: sanitizeCardPopupStartScalePct(
      rawAdmin.cardPopupStartScalePct
    ),
    cardPopupEndScalePct: sanitizeCardPopupEndScalePct(
      rawAdmin.cardPopupEndScalePct
    ),
    cardPopupLanesEnabled: sanitizeCardPopupLanesEnabled(
      rawAdmin.cardPopupLanesEnabled
    ),
    cardPopupFlightDir: sanitizeCardPopupFlightDir(
      rawAdmin.cardPopupFlightDir
    ),
    cardPopupLaneMap: sanitizeCardPopupLaneMap(rawAdmin.cardPopupLaneMap),
    ...(() => {
      const f = sanitizeCardPopupFontSizes({
        minPx: rawAdmin.cardPopupFontMinPx,
        normalPx: rawAdmin.cardPopupFontNormalPx,
        maxPx: rawAdmin.cardPopupFontMaxPx,
      });
      return {
        cardPopupFontMinPx: f.fontMinPx,
        cardPopupFontNormalPx: f.fontNormalPx,
        cardPopupFontMaxPx: f.fontMaxPx,
      };
    })(),
    radarPopupStartScalePct: sanitizeRadarPopupStartScalePct(
      rawAdmin.radarPopupStartScalePct
    ),
    radarPopupSmallScalePct: sanitizeRadarPopupSmallScalePct(
      rawAdmin.radarPopupSmallScalePct
    ),
    radarPopupLargeScalePct: sanitizeRadarPopupLargeScalePct(
      rawAdmin.radarPopupLargeScalePct
    ),
    radarPopupBigMaxUnits: sanitizeRadarPopupBigMaxUnits(
      rawAdmin.radarPopupBigMaxUnits
    ),
    shieldRegen: sanitizeShieldRegenConfig(rawAdmin.shieldRegen),
    spEconomy: sanitizeSpEconomyConfig(rawAdmin.spEconomy),
    fluxTransfer: sanitizeFluxTransferConfig(rawAdmin.fluxTransfer),
    supplyEconomy: sanitizeSupplyEconomyConfig(rawAdmin.supplyEconomy),
    supplyStack: sanitizeSupplyStackConfig(rawAdmin.supplyStack),
    enemyLevel: sanitizeEnemyLevelConfig(
      !applyLegacyMigrations && rawAdmin.enemyLevel === undefined
        ? defAdmin.enemyLevel
        : rawAdmin.enemyLevel
    ),
    shieldCrackedMult: sanitizeShieldCrackedMult(rawAdmin.shieldCrackedMult),
    shieldCrackedTurns: sanitizeShieldCrackedTurns(rawAdmin.shieldCrackedTurns),
    shieldDamageOverrides: sanitizeShieldDamageOverrides(
      rawAdmin.shieldDamageOverrides
    ),
    boxCapacity: sanitizeBoxCapacity(rawAdmin.boxCapacity),
    warehouseCapacity:
      version < 10
        ? DEFAULT_WAREHOUSE_CAPACITY
        : sanitizeWarehouseCapacity(rawAdmin.warehouseCapacity),
    ignoreFrontline:
      typeof rawAdmin.ignoreFrontline === 'boolean'
        ? rawAdmin.ignoreFrontline
        : false,
    noticeDurationSec: sanitizeNoticeDurationSec(rawAdmin.noticeDurationSec),
    ui: sanitizeAdminUiConfig(rawAdmin.ui),
    bannerDefaultsV1:
      !applyLegacyMigrations && rawAdmin.bannerDefaultsV1 === undefined
        ? defAdmin.bannerDefaultsV1
        : sanitizeBannerDefaultsV1(rawAdmin.bannerDefaultsV1),
    logExpandedRecentRounds: sanitizeLogExpandedRecentRounds(
      rawAdmin.logExpandedRecentRounds
    ),
    cardFramesPerRowDesktop: sanitizeCardFramesPerRowDesktop(
      rawAdmin.cardFramesPerRowDesktop
    ),
    cardFramesPerRowPhone: sanitizeCardFramesPerRowPhone(
      rawAdmin.cardFramesPerRowPhone
    ),
    frameFx: sanitizeFrameFxConfig(rawAdmin.frameFx),
    battleStatusStrip: sanitizeBattleStatusStripConfig(
      rawAdmin.battleStatusStrip
    ),
    supplyLoadoutSlots: sanitizeSupplyLoadoutSlots(rawAdmin.supplyLoadoutSlots),
    supplyUsesPerTurn: sanitizeSupplyUsesPerTurn(rawAdmin.supplyUsesPerTurn),
    supplyBuffMultPct: sanitizeSupplyBuffMultPct(rawAdmin.supplyBuffMultPct),
    supplyScanCount: sanitizeSupplyScanCount(rawAdmin.supplyScanCount),
    ...sanitizeSupplyShopConfig(
      migrateLegacySupplyShopAdminFields(rawAdmin as Partial<AdminConfig>)
    ),
    ...sanitizeSupplyShopExtraConfig(rawAdmin as Partial<AdminConfig>),
    extenderLevelsPerSocket: sanitizeExtenderLevelsPerSocket(
      rawAdmin.extenderLevelsPerSocket
    ),
    maxSkillModulesPerGear: sanitizeMaxSkillModulesPerGear(
      rawAdmin.maxSkillModulesPerGear
    ),
    itemLevels: sanitizeItemLevelsConfig(rawAdmin.itemLevels),
    moduleDrop: sanitizeModuleDropConfig(rawAdmin.moduleDrop),
    pirates: sanitizePiratesConfig(rawAdmin.pirates),
    turnPhase: sanitizeTurnPhaseConfig(rawAdmin.turnPhase),
    prestage: sanitizePrestageConfig(rawAdmin.prestage),
    stealth: sanitizeStealthConfig(rawAdmin.stealth),
    npcSupply: sanitizeNpcSupplyConfig(rawAdmin.npcSupply),
    supplyMaxPerTypePerBattle: sanitizeSupplyMaxPerTypePerBattle(
      rawAdmin.supplyMaxPerTypePerBattle
    ),
    skillMaxLevel: sanitizeSkillMaxLevel(rawAdmin.skillMaxLevel),
    passiveScaleAfter5: sanitizePassiveScaleAfter5(rawAdmin.passiveScaleAfter5),
    restorePctCap: sanitizeRestorePctCap(rawAdmin.restorePctCap),
    passiveSlots: sanitizePassiveSlotsConfig(rawAdmin.passiveSlots),
    activeSlots: sanitizeActiveSlotsConfig(rawAdmin.activeSlots),
    skillTiers: sanitizeSkillTiersConfig(rawAdmin.skillTiers),
    skillWpCostFactor: sanitizeSkillWpCostFactor(rawAdmin.skillWpCostFactor),
    skillCardPriceMult: sanitizeSkillCardPriceMult(rawAdmin.skillCardPriceMult),
    priceOverrides: sanitizePriceOverrides(rawAdmin.priceOverrides),
    battleRewards: sanitizeBattleRewardsConfig(rawAdmin.battleRewards),
    battlePenalty: sanitizeBattlePenaltyConfig(rawAdmin.battlePenalty),
    vouchers: sanitizeVoucherConfig(rawAdmin.vouchers),
    valueCardShop: sanitizeValueCardShopConfig(rawAdmin.valueCardShop),
    starterEvent: sanitizeStarterEventConfig(
      rawAdmin.starterEvent,
      sanitizeVoucherConfig(rawAdmin.vouchers)
    ),
    starterSupport: sanitizeStarterSupportConfig(rawAdmin.starterSupport),
    worldLevel: sanitizeWorldLevelConfig(rawAdmin.worldLevel),
    rookieBoost: sanitizeRookieBoostConfig(rawAdmin.rookieBoost),
    supplyRewards: sanitizeSupplyRewardsConfig(
      rawAdmin.supplyRewards,
      sanitizeSupplyStackConfig(rawAdmin.supplyStack).cap
    ),
    crateShop: sanitizeCrateShopConfig(rawAdmin.crateShop),
    baseSiege: sanitizeBaseSiegeConfig(rawAdmin.baseSiege),
    baseTypes: sanitizeBaseTypesConfig(rawAdmin.baseTypes),
    baseBuffs: sanitizeBaseBuffsConfig(rawAdmin.baseBuffs),
    baseCapture: sanitizeBaseCaptureConfig(rawAdmin.baseCapture),
    forceCommit: sanitizeForceCommitConfig(rawAdmin.forceCommit),
    gearRecovery: sanitizeGearRecoveryConfig(rawAdmin.gearRecovery),
    autoMissions: sanitizeAutoMissionsConfig(rawAdmin.autoMissions),
    storyteller: sanitizeStorytellerConfig(rawAdmin.storyteller),
    worldFx: sanitizeWorldFxConfig(rawAdmin.worldFx),
    baseReinforce: sanitizeBaseReinforceConfig(rawAdmin.baseReinforce),
    civilForce: sanitizeCivilForceConfig(rawAdmin.civilForce),
    supplyConvoys: sanitizeSupplyConvoysConfig(rawAdmin.supplyConvoys),
    fleetEvents: sanitizeFleetEventsConfig(rawAdmin.fleetEvents),
    gearMarket: sanitizeGearMarketConfig(rawAdmin.gearMarket),
    nationBuffs: sanitizeNationBuffsConfig(rawAdmin.nationBuffs),
    capitalDefense: sanitizeCapitalDefenseConfig(rawAdmin.capitalDefense),
    capitalGuardian: sanitizeCapitalGuardianConfig(rawAdmin.capitalGuardian),
    baseCombatSkills: sanitizeBaseCombatSkillsConfig(rawAdmin.baseCombatSkills),
    cruiseMissile: sanitizeCruiseMissileConfig(rawAdmin.cruiseMissile),
    fleets: sanitizeFleetsConfig(rawAdmin.fleets),
    travel: sanitizeTravelConfig(rawAdmin.travel),
    admirals: sanitizeAdmiralsConfig(rawAdmin.admirals),
    secretaries: sanitizeSecretariesConfig(rawAdmin.secretaries),
    raids: sanitizeRaidsConfig(rawAdmin.raids),
    raidRewards: sanitizeRaidRewardsConfig(rawAdmin.raidRewards),
    buffCards: sanitizeBuffCardsConfig(rawAdmin.buffCards),
    npcBuffCards: sanitizeNpcBuffCardsConfig(rawAdmin.npcBuffCards),
    voice: sanitizeVoiceConfig(rawAdmin.voice as AdminConfig['voice']),
    cardTiers: sanitizeCardTiersConfig(rawAdmin.cardTiers),
    mysteryBoxes: sanitizeMysteryBoxesConfig(rawAdmin.mysteryBoxes),
    medals: sanitizeMedalsConfig(rawAdmin.medals),
    monthlyEconomy: sanitizeMonthlyEconomyConfig(rawAdmin.monthlyEconomy),
    showMonthReport:
      typeof rawAdmin.showMonthReport === 'boolean'
        ? rawAdmin.showMonthReport
        : true,
    skillMods: sanitizeSkillMods(
      rawAdmin.skillMods,
      Array.isArray(rawAdmin.iconCatalogMods) ? rawAdmin.iconCatalogMods : []
    ),
    cardShop: sanitizeCardShopConfig(rawAdmin.cardShop),
    mapPack: sanitizedMapPack,
    events: (() => {
      if (!applyLegacyMigrations && rawAdmin.events === undefined) {
        return defAdmin.events;
      }
      const migratedEvents = sanitizeGameEvents(rawAdmin.events);
      if (applyLegacyMigrations) {
        const migratedThreat = sanitizeThreatConfig(rawAdmin.threat);
        if (!migratedThreat.templateAdded) {
          if (!migratedEvents.some((ev) => ev.id === SYS_EVENT_ENEMY_REINFORCE_ID)) {
            const reinforceTpl = SYS_EVENT_TEMPLATES.find(
              (ev) => ev.id === SYS_EVENT_ENEMY_REINFORCE_ID
            );
            if (reinforceTpl) {
              migratedEvents.push({
                ...cloneGameEvent(reinforceTpl),
                enabled: false,
              });
            }
          }
        }
      }
      return migratedEvents;
    })(),
    eventCaps: sanitizeEventCaps(rawAdmin.eventCaps),
    eventTimezone: sanitizeEventTimezone(rawAdmin.eventTimezone),
    eventScales: sanitizeEventScales(rawAdmin.eventScales),
    eventSystem: sanitizeEventSystemConfig(rawAdmin.eventSystem),
    events3V1:
      !applyLegacyMigrations && rawAdmin.events3V1 === undefined
        ? defAdmin.events3V1
        : rawAdmin.events3V1 === true,
    reinforcements: sanitizeReinforcementsConfig(rawAdmin.reinforcements),
    stun: sanitizeStunConfig(rawAdmin.stun),
    worldTime: sanitizeWorldTimeConfig(rawAdmin.worldTime),
    threat: (() => {
      const migratedThreat = sanitizeThreatConfig(
        !applyLegacyMigrations && rawAdmin.threat === undefined
          ? defAdmin.threat
          : rawAdmin.threat
      );
      if (applyLegacyMigrations && !migratedThreat.templateAdded) {
        migratedThreat.templateAdded = true;
      }
      return migratedThreat;
    })(),
    baseLife: sanitizeBaseLifeConfig(rawAdmin.baseLife),
    nation: sanitizeNationConfig(rawAdmin.nation),
    switchesOnV1: hadSwitchesOnV1,
    skillMaxV30: hadSkillMaxV30,
    intelBagMigrated:
      !applyLegacyMigrations && rawAdmin.intelBagMigrated === undefined
        ? defAdmin.intelBagMigrated
        : sanitizeIntelBagMigrated(rawAdmin.intelBagMigrated),
    eventsMonthV1:
      !applyLegacyMigrations && rawAdmin.eventsMonthV1 === undefined
        ? defAdmin.eventsMonthV1
        : sanitizeEventsMonthV1(rawAdmin.eventsMonthV1),
    merchantEventsV1:
      !applyLegacyMigrations && rawAdmin.merchantEventsV1 === undefined
        ? defAdmin.merchantEventsV1
        : sanitizeMerchantEventsV1(rawAdmin.merchantEventsV1),
    galacticFederationEventV1:
      !applyLegacyMigrations && rawAdmin.galacticFederationEventV1 === undefined
        ? defAdmin.galacticFederationEventV1
        : sanitizeGalacticFederationEventV1(rawAdmin.galacticFederationEventV1),
    wpWeekMonthsV1:
      !applyLegacyMigrations && rawAdmin.wpWeekMonthsV1 === undefined
        ? defAdmin.wpWeekMonthsV1
        : sanitizeWpWeekMonthsV1(rawAdmin.wpWeekMonthsV1),
    voiceV2Applied:
      !applyLegacyMigrations && rawAdmin.voiceV2Applied === undefined
        ? defAdmin.voiceV2Applied
        : sanitizeVoiceV2Applied(rawAdmin.voiceV2Applied),
    supplyPassiveV2Applied:
      !applyLegacyMigrations && rawAdmin.supplyPassiveV2Applied === undefined
        ? defAdmin.supplyPassiveV2Applied
        : sanitizeSupplyPassiveV2Applied(rawAdmin.supplyPassiveV2Applied),
    policiesV2Applied:
      !applyLegacyMigrations && rawAdmin.policiesV2Applied === undefined
        ? defAdmin.policiesV2Applied
        : sanitizePoliciesV2Applied(rawAdmin.policiesV2Applied),
    showRawI18nKeys: Boolean(rawAdmin.showRawI18nKeys),
  };

  if (!applyLegacyMigrations) {
    return rawBuiltAdminConfig;
  }

  return applyGalacticFederationEventV1Migration(
    applyPoliciesV2Migration(
      applySupplyPassiveV2Migration(
        applyVoiceV2Migration(
          applyEnemyLevelRangesV2Migration(
            applyThreatReinforceOffMigration(
              applyWpWeekMonthsV1Migration(
                applyMerchantEventsV1Migration(
                  applyBannerDefaultsV1Migration(
                    applyEventsMonthV1Migration(
                      applyIntelDefaultsV2Migration(
                        applyIntelBagMigration(
                          applyDefaultSkillMaxV30(
                            applyDefaultSwitchesOn(rawBuiltAdminConfig)
                          ),
                          rawAdmin.prestage
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
    ),
    options.worldDay ?? 0
  );
}

/**
 * Pure, crash-proof save migration from v1/v2/v3/v4 into canonical v16 (chained through each save version).
 */
export function migrateSaveData(
  persistedState: unknown,
  version: number,
  rng: () => number = Math.random
): PersistedCampaignState {
  if (!persistedState || typeof persistedState !== 'object') {
    setActiveMapPack(null);
    return createFreshCampaignState('Vance', 'striker', rng);
  }

  const raw = persistedState as Record<string, unknown>;
  const rawAdmin = (raw.adminConfig ?? {}) as Partial<AdminConfig>;
  const sanitizedMapPack = sanitizeMapPack(rawAdmin.mapPack);
  setActiveMapPack(sanitizedMapPack);

  const fallback = createFreshCampaignState('Vance', 'striker', rng);
  const language: Language =
    raw.language === 'en' || raw.language === 'vi' ? raw.language : 'vi';
  const rawSpeed = Number(raw.battleSpeed) as BattleSpeed;
  const battleSpeed: BattleSpeed = VALID_SPEEDS.has(rawSpeed) ? rawSpeed : 1;
  const skipAnimations = Boolean(raw.skipAnimations);
  const battleViewMode: BattleViewMode | null =
    raw.battleViewMode === 'card' || raw.battleViewMode === 'radar'
      ? raw.battleViewMode
      : null;
  const muted = typeof raw.muted === 'boolean' ? raw.muted : true;
  const hasSaveData = Boolean(raw.hasSaveData);
  const selectedSectorId =
    typeof raw.selectedSectorId === 'string' &&
    Boolean(getMapNodeById(raw.selectedSectorId))
      ? raw.selectedSectorId
      : getDefaultSelectedNodeId();

  const hadSwitchesOnV1 = sanitizeSwitchesOnV1(rawAdmin.switchesOnV1);
  const rawPilotWorldDay =
    raw.pilot &&
    typeof raw.pilot === 'object' &&
    typeof (raw.pilot as Partial<PilotAccount>).worldClock?.worldDay === 'number'
      ? (raw.pilot as Partial<PilotAccount>).worldClock!.worldDay
      : 0;
  const adminConfig = sanitizeAdminConfig(rawAdmin, {
    saveVersion: version,
    applyLegacyMigrations: true,
    sanitizedMapPack,
    worldDay: rawPilotWorldDay,
  });

  const rawInvFilter = (raw.inventoryFilterState ?? {}) as Partial<InventoryFilterState>;
  const inventoryFilterState: InventoryFilterState = {
    ...getDefaultInventoryFilterState(),
    ...rawInvFilter,
    rarities: Array.isArray(rawInvFilter.rarities) ? rawInvFilter.rarities : [],
    tiers: Array.isArray(rawInvFilter.tiers) ? rawInvFilter.tiers : [],
  };

  const rawQuickSell = (raw.quickSellConfig ?? {}) as Partial<QuickSellFilterConfig>;
  const quickSellConfig: QuickSellFilterConfig = {
    ...DEFAULT_QUICK_SELL_CONFIG,
    ...rawQuickSell,
  };

  const battlesUntilRestock = Math.max(
    1,
    Math.floor(
      Number(raw.battlesUntilRestock) || SHOP_STOCK_CONFIG.restockEveryNBattles
    )
  );

  // Case A: v4 / v5 (`pilot` object present)
  if (version >= 4 && raw.pilot && typeof raw.pilot === 'object') {
    const rawPilot = raw.pilot as Partial<PilotAccount>;
    const convertedInventory = Array.isArray(rawPilot.inventory)
      ? rawPilot.inventory
          .map((it) => convertLegacyItemInstance(it, rng, adminConfig.itemLevels))
          .filter((it): it is ItemInstance => it !== null)
      : [];

    const invIds = new Set<string>();
    const rawInventory: ItemInstance[] = [];
    for (const it of convertedInventory) {
      if (invIds.has(it.instanceId)) continue;
      invIds.add(it.instanceId);
      rawInventory.push(it);
    }

    const rawWarehouse: ItemInstance[] = [];
    if (version >= 10 && Array.isArray(rawPilot.warehouse)) {
      const warehouseIds = new Set<string>();
      for (const entry of rawPilot.warehouse) {
        const converted = convertLegacyItemInstance(
          entry,
          rng,
          adminConfig.itemLevels
        );
        if (!converted) continue;
        if (invIds.has(converted.instanceId)) continue;
        if (warehouseIds.has(converted.instanceId)) continue;
        warehouseIds.add(converted.instanceId);
        rawWarehouse.push(converted);
      }
    }

    const sanitizedWorldClock =
      version < 10
        ? createDefaultWorldClock()
        : sanitizeWorldClock(rawPilot.worldClock);

    const claimedIds = new Set<string>();

    const activeGearId: MechClassId = VALID_CLASSES.has(
      rawPilot.activeGearId as MechClassId
    )
      ? (rawPilot.activeGearId as MechClassId)
      : 'striker';

    const gears = {} as Record<MechClassId, GearUnit>;
    for (const cls of MECH_CLASS_LIST) {
      const rawGear = rawPilot.gears?.[cls.id];
      const baseGear = createDefaultGearUnit(cls.id, cls.id === activeGearId);
      if (rawGear && typeof rawGear === 'object') {
        const cleanEquipped = { ...EMPTY_EQUIPPED_SLOT_IDS };
        for (const slot of EQUIPMENT_SLOTS) {
          const refId = rawGear.equipped?.[slot];
          if (
            typeof refId === 'string' &&
            invIds.has(refId) &&
            !claimedIds.has(refId)
          ) {
            cleanEquipped[slot] = refId;
            claimedIds.add(refId);
          }
        }
        const cleanLevel = Math.max(1, Math.floor(Number(rawGear.level) || 1));
        const { skillLevels, equippedSkillBar, equippedPassives } =
          sanitizeGearSkills(
            cls.id,
            rawGear.skillLevels,
            rawGear.equippedSkillBar,
            rawGear.equippedPassives,
            cleanLevel,
            adminConfig.passiveSlots,
            version < 14,
            adminConfig.skillMods
          );
        gears[cls.id] = {
          classId: cls.id,
          owned: Boolean(rawGear.owned),
          level: cleanLevel,
          exp: Math.max(0, Number(rawGear.exp) || 0),
          unspentPoints: Math.max(0, Number(rawGear.unspentPoints) || 0),
          allocatedPoints: {
            ...EMPTY_STAT_BLOCK,
            ...(rawGear.allocatedPoints ?? {}),
          },
          equipped: cleanEquipped,
          skillLevels,
          equippedSkillBar,
          equippedPassives,
          supplyLoadout: sanitizeSupplyLoadout(
            rawGear.supplyLoadout,
            adminConfig.supplyLoadoutSlots ?? DEFAULT_SUPPLY_LOADOUT_SLOTS
          ),
          extenders: sanitizeGearExtenders(rawGear.extenders),
          tactics: (() => {
            const sanitizedTactics = sanitizeGearTactics(cls.id, rawGear.tactics);
            if (!hadSwitchesOnV1 && sanitizedTactics.simple) {
              return {
                ...sanitizedTactics,
                simple: {
                  ...sanitizedTactics.simple,
                  autoSupplies: {
                    ...sanitizeAutoSuppliesConfig(sanitizedTactics.simple.autoSupplies),
                    enabled: true,
                  },
                },
              };
            }
            return sanitizedTactics;
          })(),
          battlesWon: Math.max(0, Number(rawGear.battlesWon) || 0),
          battlesFought: Math.max(0, Number(rawGear.battlesFought) || 0),
        };
      } else {
        gears[cls.id] = baseGear;
      }
    }

    if (!gears[activeGearId].owned) {
      const anyOwned = MECH_CLASS_LIST.find((c) => gears[c.id].owned);
      if (!anyOwned) {
        gears[activeGearId].owned = true;
      }
    }

    const finalActiveGearId = gears[activeGearId].owned
      ? activeGearId
      : MECH_CLASS_LIST.find((c) => gears[c.id].owned)?.id ?? 'striker';

    const filteredUnlockedSectorIds = Array.isArray(rawPilot.unlockedSectorIds)
      ? Array.from(
          new Set(
            rawPilot.unlockedSectorIds.filter(
              (s): s is string =>
                typeof s === 'string' && Boolean(getMapNodeById(s))
            )
          )
        )
      : [];
    const unlockedSectorIds =
      filteredUnlockedSectorIds.length > 0
        ? filteredUnlockedSectorIds
        : [getDefaultSelectedNodeId()];

    const capturedSectorIds = Array.isArray(rawPilot.capturedSectorIds)
      ? Array.from(
          new Set(
            rawPilot.capturedSectorIds.filter(
              (s): s is string =>
                typeof s === 'string' && Boolean(getMapNodeById(s))
            )
          )
        )
      : [];

    const ownedOpeningCards = Array.isArray(rawPilot.ownedOpeningCards)
      ? Array.from(
          new Set(
            rawPilot.ownedOpeningCards.filter(
              (id) =>
                typeof id === 'string' && Boolean(getOpeningCardById(id, adminConfig))
            )
          )
        )
      : [];

    const rawShop: ShopItemListing[] = Array.isArray(raw.shopStock)
      ? raw.shopStock
          .map((it) => {
            const converted = convertLegacyItemInstance(
              it,
              rng,
              adminConfig.itemLevels
            );
            if (!converted) return null;
            const soldOut = Boolean(
              (it as Record<string, unknown>)?.soldOut
            );
            return { ...converted, soldOut } as ShopItemListing;
          })
          .filter((it): it is ShopItemListing => it !== null)
      : [];

    const activeGearLevel = gears[finalActiveGearId].level;

    // Sanitize per-base runtime state (allied/hostile, operational/damaged/repairing, under attack)
    const defaultBases = createInitialBaseStates();
    const cleanBaseStates: Record<string, BaseRuntimeState> = {};
    for (const sec of getMapNodes()) {
      const rawB = rawPilot.baseStates?.[sec.id];
      const defB = defaultBases[sec.id];
      if (rawB && typeof rawB === 'object') {
        const rawCleanLife = sanitizeBaseLifeState(
          rawB.life,
          sec.baseType,
          adminConfig.baseLife
        );
        const cleanLifeWithSquads = rawCleanLife
          ? ensureLifeLocalAndPatrolSquads(
              rawCleanLife,
              sec,
              adminConfig.forceCommit,
              adminConfig.baseTypes
            )
          : undefined;
        const cleanLifeWithCore =
          cleanLifeWithSquads && rawPilot.coreBuildingsV2Applied !== true
            ? ensureCoreBuildingsOnLife(
                cleanLifeWithSquads,
                adminConfig.baseLife
              )
            : cleanLifeWithSquads;
        const cleanLifePreKho =
          cleanLifeWithCore && rawPilot.tramVanTaiV2Applied !== true
            ? ensureTramVanTaiOnLife(cleanLifeWithCore, adminConfig.baseLife)
            : cleanLifeWithCore;
        const cleanLife = cleanLifePreKho
          ? migrateSpareDockToGearStock(
              cleanLifePreKho,
              sec,
              rawPilot as PilotAccount,
              adminConfig.baseLife,
              adminConfig.baseTypes,
              adminConfig.gearMarket
            )
          : undefined;
        const rawSnap = rawB.siegeMaxSnapshot;
        const cleanRawSnap =
          rawSnap &&
          typeof rawSnap === 'object' &&
          typeof rawSnap.hp === 'number' &&
          Number.isFinite(rawSnap.hp) &&
          rawSnap.hp > 0 &&
          typeof rawSnap.shield === 'number' &&
          Number.isFinite(rawSnap.shield) &&
          rawSnap.shield >= 0
            ? {
                hp: Math.max(1, Math.round(rawSnap.hp)),
                shield: Math.max(0, Math.round(rawSnap.shield)),
              }
            : undefined;
        const hasRawShield =
          typeof rawB.siegeShield === 'number' && Number.isFinite(rawB.siegeShield);
        const hasRawHp =
          typeof rawB.siegeHp === 'number' && Number.isFinite(rawB.siegeHp);
        const resolvedSiege =
          hasRawShield || hasRawHp || cleanRawSnap
            ? getBaseSiege(
                {
                  ...defB,
                  ...(hasRawShield ? { siegeShield: rawB.siegeShield } : {}),
                  ...(hasRawHp ? { siegeHp: rawB.siegeHp } : {}),
                  ...(cleanRawSnap ? { siegeMaxSnapshot: cleanRawSnap } : {}),
                  ...(cleanLife ? { life: cleanLife } : {}),
                },
                sec.baseType,
                adminConfig.baseSiege,
                adminConfig.baseLife,
                adminConfig.baseTypes,
                sec.baseTypeVariant
              )
            : null;
        const cleanSiegeShield =
          hasRawShield && resolvedSiege ? resolvedSiege.shield : undefined;
        const cleanSiegeHp =
          hasRawHp && resolvedSiege ? resolvedSiege.hp : undefined;
        const cleanSiegeMaxSnapshot =
          resolvedSiege && (hasRawShield || hasRawHp || cleanRawSnap)
            ? { hp: resolvedSiege.maxHp, shield: resolvedSiege.maxShield }
            : undefined;
        const cleanLastAttacked =
          typeof rawB.lastAttackedMonth === 'number' &&
          Number.isFinite(rawB.lastAttackedMonth) &&
          rawB.lastAttackedMonth >= 1
            ? Math.floor(rawB.lastAttackedMonth)
            : undefined;
        const cleanLastRepairHp =
          typeof rawB.lastRepairHpMonth === 'number' &&
          Number.isFinite(rawB.lastRepairHpMonth) &&
          rawB.lastRepairHpMonth >= 1
            ? Math.floor(rawB.lastRepairHpMonth)
            : undefined;
        const cleanLastRepairShield =
          typeof rawB.lastRepairShieldMonth === 'number' &&
          Number.isFinite(rawB.lastRepairShieldMonth) &&
          rawB.lastRepairShieldMonth >= 1
            ? Math.floor(rawB.lastRepairShieldMonth)
            : undefined;
        const cleanRaidDeadlineDay =
          typeof rawB.raidDeadlineDay === 'number' &&
          Number.isFinite(rawB.raidDeadlineDay) &&
          rawB.raidDeadlineDay >= 0
            ? Math.floor(rawB.raidDeadlineDay)
            : undefined;

        const cleanBuffs = sanitizeBaseBuffsMap(rawB.buffs);
        const cleanTangVien = sanitizeBaseTangVienState(rawB.tangVien);
        const cleanTakeover = sanitizeBaseTakeoverState(rawB.takeover);
        const cleanForceCommit = sanitizeBaseForceCommit(rawB.forceCommit);
        const cleanAutoOrders = sanitizeBaseAutoOrders(
          rawB.autoOrders,
          adminConfig.autoMissions
        );
        const cleanAutoRunHistory = sanitizeAutoRunHistory(rawB.autoRunHistory);
        const cleanKeepHomePct =
          typeof rawB.keepHomePct === 'number' && Number.isFinite(rawB.keepHomePct)
            ? Math.max(0, Math.min(100, Math.round(rawB.keepHomePct)))
            : undefined;
        const cleanHelpMaxGear =
          rawB.helpMaxGear === null
            ? null
            : typeof rawB.helpMaxGear === 'number' &&
                Number.isFinite(rawB.helpMaxGear) &&
                rawB.helpMaxGear >= 0
              ? Math.max(0, Math.min(999_999_999, Math.floor(rawB.helpMaxGear)))
              : undefined;
        const cleanCmdrHelp =
          rawB.cmdrHelp === 'ask' ||
          rawB.cmdrHelp === 'auto' ||
          rawB.cmdrHelp === 'never'
            ? rawB.cmdrHelp
            : undefined;
        const cleanCmdrHelpRetryAfterDay =
          typeof rawB.cmdrHelpRetryAfterDay === 'number' &&
          Number.isFinite(rawB.cmdrHelpRetryAfterDay) &&
          rawB.cmdrHelpRetryAfterDay >= 0
            ? Math.floor(rawB.cmdrHelpRetryAfterDay)
            : undefined;

        cleanBaseStates[sec.id] = {
          faction:
            rawB.faction === 'allied' ||
            rawB.faction === 'hostile' ||
            rawB.faction === 'neutral'
              ? rawB.faction
              : defB.faction,
          status:
            rawB.status === 'operational' ||
            rawB.status === 'damaged' ||
            rawB.status === 'repairing'
              ? rawB.status
              : defB.status,
          repairMonthsRemaining: Math.max(
            0,
            Math.min(2, Number(rawB.repairMonthsRemaining) || 0)
          ),
          underAttack: Boolean(rawB.underAttack),
          attackCountdownMonths: Math.max(
            0,
            Number(rawB.attackCountdownMonths) || 0
          ),
          attackFromSectorId:
            typeof rawB.attackFromSectorId === 'string' &&
            Boolean(getMapNodeById(rawB.attackFromSectorId))
              ? rawB.attackFromSectorId
              : null,
          ...(cleanRaidDeadlineDay !== undefined
            ? { raidDeadlineDay: cleanRaidDeadlineDay }
            : {}),
          ...(cleanSiegeShield !== undefined ? { siegeShield: cleanSiegeShield } : {}),
          ...(cleanSiegeHp !== undefined ? { siegeHp: cleanSiegeHp } : {}),
          ...(cleanSiegeMaxSnapshot !== undefined
            ? { siegeMaxSnapshot: cleanSiegeMaxSnapshot }
            : {}),
          ...(cleanLastAttacked !== undefined
            ? { lastAttackedMonth: cleanLastAttacked }
            : {}),
          ...(cleanLastRepairHp !== undefined
            ? { lastRepairHpMonth: cleanLastRepairHp }
            : {}),
          ...(cleanLastRepairShield !== undefined
            ? { lastRepairShieldMonth: cleanLastRepairShield }
            : {}),
          ...(cleanLife ? { life: cleanLife } : {}),
          ...(cleanBuffs ? { buffs: cleanBuffs } : {}),
          ...(cleanTangVien ? { tangVien: cleanTangVien } : {}),
          ...(cleanTakeover ? { takeover: cleanTakeover } : {}),
          ...(cleanForceCommit ? { forceCommit: cleanForceCommit } : {}),
          autoOrders: cleanAutoOrders,
          ...(cleanAutoRunHistory ? { autoRunHistory: cleanAutoRunHistory } : {}),
          ...(cleanKeepHomePct !== undefined ? { keepHomePct: cleanKeepHomePct } : {}),
          ...(cleanHelpMaxGear !== undefined ? { helpMaxGear: cleanHelpMaxGear } : {}),
          ...(cleanCmdrHelp !== undefined ? { cmdrHelp: cleanCmdrHelp } : {}),
          ...(cleanCmdrHelpRetryAfterDay !== undefined
            ? { cmdrHelpRetryAfterDay: cleanCmdrHelpRetryAfterDay }
            : {}),
        };
      } else {
        cleanBaseStates[sec.id] = {
          ...defB,
          faction: capturedSectorIds.includes(sec.id) ? 'allied' : defB.faction,
          autoOrders: createDefaultBaseAutoOrders(adminConfig.autoMissions),
        };
      }
    }

    const firstAlliedId = getFirstAlliedNodeId();
    const seededUnlockedSectors = Array.from(
      new Set([
        ...unlockedSectorIds,
        firstAlliedId,
        ...neighbours(firstAlliedId),
      ])
    );
    const finalUnlockedSectors = mergeVisibleUnlockedSectors({
      baseStates: cleanBaseStates,
      unlockedSectorIds: seededUnlockedSectors,
    });

    const rawConsumables: ConsumableItem[] = sanitizeConsumables(
      rawPilot.consumables,
      getSupplyStackCap(adminConfig)
    );

    const pilotNameClean =
      typeof rawPilot.name === 'string' && rawPilot.name.trim().length > 0
        ? rawPilot.name.slice(0, 18)
        : 'Vance';
    const rawLegacyFormation =
      rawPilot.squadFormation ??
      (rawPilot as Record<string, unknown>).formation ??
      (raw as Record<string, unknown>).formation;
    const { squadFormation, formationCustomized } = migrateLegacySquadFormation(
      rawLegacyFormation,
      pilotNameClean,
      finalActiveGearId,
      adminConfig.formation,
      rawPilot.formationCustomized
    );

    let migratedCredits = Math.max(0, Number(rawPilot.credits) || 0);

    if (version < 13) {
      const boxCap = adminConfig.boxCapacity ?? DEFAULT_BOX_CAPACITY;
      const whCap = adminConfig.warehouseCapacity ?? DEFAULT_WAREHOUSE_CAPACITY;
      const usedInstanceIds = new Set<string>([
        ...invIds,
        ...rawWarehouse.map((it) => it.instanceId),
      ]);
      const createdByTemplateId = new Map<string, ItemInstance[]>();

      const rawModules = (rawPilot as Record<string, unknown>).modules;
      if (Array.isArray(rawModules)) {
        const mergedStacks = new Map<string, number>();
        for (const entry of rawModules) {
          if (!entry || typeof entry !== 'object') continue;
          const rawEntry = entry as { templateId?: unknown; count?: unknown };
          const templateId =
            typeof rawEntry.templateId === 'string'
              ? rawEntry.templateId.trim()
              : '';
          if (!templateId || !getModuleTemplateById(templateId)) continue;
          if (
            typeof rawEntry.count !== 'number' ||
            !Number.isFinite(rawEntry.count)
          ) {
            continue;
          }
          const clamped = Math.max(1, Math.min(99, Math.round(rawEntry.count)));
          const prev = mergedStacks.get(templateId) ?? 0;
          mergedStacks.set(templateId, Math.min(99, prev + clamped));
        }

        for (const [templateId, count] of mergedStacks.entries()) {
          for (let k = 0; k < count; k++) {
            const inst = generateItemInstance({ templateId }, rng);
            if (usedInstanceIds.has(inst.instanceId)) {
              inst.instanceId = `${inst.instanceId}_${usedInstanceIds.size}`;
            }
            usedInstanceIds.add(inst.instanceId);

            if (rawInventory.length < boxCap) {
              rawInventory.push(inst);
              const queue = createdByTemplateId.get(templateId) ?? [];
              queue.push(inst);
              createdByTemplateId.set(templateId, queue);
            } else if (rawWarehouse.length < whCap) {
              rawWarehouse.push(inst);
              const queue = createdByTemplateId.get(templateId) ?? [];
              queue.push(inst);
              createdByTemplateId.set(templateId, queue);
            } else {
              migratedCredits += getSellPrice(inst);
            }
          }
        }
      }

      for (const cls of MECH_CLASS_LIST) {
        const gear = gears[cls.id];
        if (!gear) continue;
        const unlockedCount = getUnlockedExtenderCount(gear, adminConfig);
        const seenEffectOnGear = new Set<string>();
        const seenSkillOnGear = new Set<string>();
        const convertedExtenders: (string | null)[] = Array(
          DEFAULT_EXTENDER_SLOT_COUNT
        ).fill(null);

        for (let i = 0; i < DEFAULT_EXTENDER_SLOT_COUNT; i++) {
          const val = gear.extenders?.[i] ?? null;
          if (!val || i >= unlockedCount) {
            convertedExtenders[i] = null;
            continue;
          }
          const tpl = getModuleTemplateById(val);
          if (tpl) {
            const effKey = `${tpl.family}:${tpl.effectKey}`;
            if (
              seenEffectOnGear.has(effKey) ||
              (tpl.skillId && seenSkillOnGear.has(tpl.skillId))
            ) {
              convertedExtenders[i] = null;
              continue;
            }
            const assigned = createdByTemplateId.get(val)?.shift();
            if (assigned) {
              convertedExtenders[i] = assigned.instanceId;
              seenEffectOnGear.add(effKey);
              if (tpl.skillId) {
                seenSkillOnGear.add(tpl.skillId);
              }
            }
          } else {
            convertedExtenders[i] = val;
          }
        }

        gears[cls.id] = {
          ...gear,
          extenders: convertedExtenders,
        };
      }
    }

    const sanitizedGears = sanitizeGearExtendersAcrossPilot(
      gears,
      rawInventory,
      rawWarehouse
    );

    const migratedCampaignMonth = Math.max(1, Number(rawPilot.campaignMonth) || 1);
    const sanitizedPirateIncidents = sanitizePirateIncidents(
      rawPilot.pirateIncidents,
      migratedCampaignMonth,
      adminConfig.pirates
    );
    const sanitizedTradeRoutes = sanitizePilotTradeRoutes(rawPilot.tradeRoutes);
    const sanitizedStoryteller = sanitizePilotStoryteller(rawPilot.storyteller);
    const sanitizedWorldFxOps = sanitizePilotWorldFxOps(rawPilot.worldFxOps);
    const sanitizedBaseReinforcements = sanitizePilotBaseReinforcements(
      rawPilot.baseReinforcements
    );
    const autoDeployOrder = sanitizeAutoDeployOrder(rawPilot.autoDeployOrder);
    const quotaTotal = Math.floor(Number(rawPilot.reinforceQuota?.total)) || 0;
    const quotaLeft = Math.min(
      quotaTotal,
      Math.floor(Number(rawPilot.reinforceQuota?.left)) || 0
    );
    const sanitizedCivilForce = sanitizePilotCivilForceState(
      rawPilot.civilForce
    );
    const sanitizedSupplyConvoys = sanitizePilotSupplyConvoys(
      rawPilot.supplyConvoys
    );
    const sanitizedFleetEvents = sanitizePilotFleetEvents(
      rawPilot.fleetEvents
    );
    const sanitizedGearShipments = sanitizePilotGearShipments(
      rawPilot.gearShipments
    );
    const sanitizedNationGearPriceOverridePct =
      typeof rawPilot.nationGearPriceOverridePct === 'number' &&
      Number.isFinite(rawPilot.nationGearPriceOverridePct) &&
      rawPilot.nationGearPriceOverridePct > 0
        ? Math.min(999_999_999, Math.max(1, Math.round(rawPilot.nationGearPriceOverridePct)))
        : undefined;
    const sanitizedEnemyNationGearPriceOverridePct =
      typeof rawPilot.enemyNationGearPriceOverridePct === 'number' &&
      Number.isFinite(rawPilot.enemyNationGearPriceOverridePct) &&
      rawPilot.enemyNationGearPriceOverridePct > 0
        ? Math.min(
            999_999_999,
            Math.max(1, Math.round(rawPilot.enemyNationGearPriceOverridePct))
          )
        : undefined;

    const sanitizedSectorSupply = sanitizeSectorSupply(rawPilot.sectorSupply);
    const sanitizedCards = sanitizeOwnedCards(rawPilot.cards);
    const sanitizedStarterEventGranted = sanitizeStarterEventGranted(
      rawPilot.starterEventGranted
    );
    const sanitizedBuffCards = sanitizePilotBuffCards(rawPilot.buffCards);
    const sanitizedMedals = sanitizePilotMedals(rawPilot.medals);
    const sanitizedActiveBuffs = sanitizePilotActiveBuffs(
      rawPilot.activeBuffs,
      rawPilot.activeExpBoostBattles
    );

    const sanitizedNationForceCommit = sanitizeNationForceCommit(
      rawPilot.nationForceCommit
    );
    const sanitizedNationFund =
      typeof rawPilot.nationFund === 'number' &&
      Number.isFinite(rawPilot.nationFund)
        ? Math.round(rawPilot.nationFund)
        : undefined;
    const sanitizedNationWp =
      typeof rawPilot.nationWp === 'number' &&
      Number.isFinite(rawPilot.nationWp)
        ? Math.max(0, Math.round(rawPilot.nationWp))
        : undefined;
    const rawWpEx =
      rawPilot.wpExchange && typeof rawPilot.wpExchange === 'object'
        ? (rawPilot.wpExchange as Partial<{ month: unknown; usedWp: unknown }>)
        : undefined;
    const sanitizedWpExchange =
      rawWpEx &&
      typeof rawWpEx.month === 'number' &&
      Number.isFinite(rawWpEx.month)
        ? {
            month: Math.max(0, Math.floor(rawWpEx.month)),
            usedWp:
              typeof rawWpEx.usedWp === 'number' &&
              Number.isFinite(rawWpEx.usedWp)
                ? Math.max(0, Math.round(rawWpEx.usedWp))
                : 0,
          }
        : undefined;
    const sanitizedWorldNews = sanitizeWorldNews(
      rawPilot.worldNews,
      adminConfig.baseLife?.newsSize
    );
    const applyPopFixV1 = rawPilot.popFixV1Applied !== true;
    let liftedAnyBaseForPopFix = false;
    const baseLifeCfgForPopFix = sanitizeBaseLifeConfig(adminConfig.baseLife);
    if (applyPopFixV1) {
      for (const sec of getMapNodes()) {
        const st = cleanBaseStates[sec.id];
        const life = st?.life;
        if (!st || !life) continue;
        const completedBuildings = life.buildings
          .filter((b) => b.level > 0)
          .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));
        const mods = getBaseModifiers(
          {
            baseType: sec.baseType,
            tier: life.tier,
            traits: life.traits,
            buildings: completedBuildings,
            pop: life.pop,
            garrison: life.garrison,
            support: life.support,
            effects: life.effectRows,
            mkFloor: life.mkFloor,
            capitalScaled: life.capitalScaled,
          },
          baseLifeCfgForPopFix
        );
        const maxPop = getBaseEffectivePopCap(
          life,
          sec.baseType,
          baseLifeCfgForPopFix,
          mods.popCapMultPct
        );
        if (maxPop > 0 && life.pop < maxPop * 0.5) {
          cleanBaseStates[sec.id] = {
            ...st,
            life: {
              ...life,
              pop: Math.round(maxPop * 0.5),
              popCarry: 0,
            },
          };
          liftedAnyBaseForPopFix = true;
        }
      }
    }
    let nextWorldNewsAfterPopFix = sanitizedWorldNews;
    if (liftedAnyBaseForPopFix) {
      const newsCap = Math.max(
        0,
        Math.floor(adminConfig.baseLife?.newsSize ?? 100)
      );
      const capitalId =
        getMapNodes().find((n) => n.baseType === 'capital')?.id ??
        getMapNodes()[0]?.id ??
        'vss_hq';
      const entry: WorldNewsEntry = {
        day: Math.max(0, Math.floor(sanitizedWorldClock.worldDay ?? 0)),
        kind: 'economy',
        sectorId: capitalId,
        params: { type: 'pop_fix_restore' },
      };
      const mergedNews = [...(sanitizedWorldNews ?? []), entry];
      nextWorldNewsAfterPopFix =
        newsCap === 0
          ? []
          : mergedNews.length > newsCap
            ? mergedNews.slice(mergedNews.length - newsCap)
            : mergedNews;
    }
    const sanitizedManagers = sanitizePilotManagers(rawPilot.managers);
    const sanitizedNationInbox = sanitizePilotNationInbox(
      rawPilot.nationInbox,
      adminConfig.nation?.inbox?.historySize
    );
    const sanitizedNationWithdraw = sanitizePilotNationWithdraw(
      rawPilot.nationWithdraw
    );
    const sanitizedNationLedger = sanitizePilotNationLedger(
      rawPilot.nationLedger,
      adminConfig.nation?.ledgerSize
    );
    const sanitizedNationPolicies = sanitizePilotNationPolicies(
      rawPilot.nationPolicies,
      adminConfig.nation
    );
    const sanitizedNationBuffs = sanitizePilotNationBuffs(
      rawPilot.nationBuffs,
      adminConfig.nationBuffs
    );
    const sanitizedRevengeStreak = sanitizeRevengeStreak(
      rawPilot.revengeStreak,
      adminConfig.nationBuffs
    );
    const sanitizedCapitalGuardians = sanitizePilotCapitalGuardians(
      rawPilot.capitalGuardians
    );
    const sanitizedFleets = sanitizePilotFleets(
      rawPilot.fleets,
      { baseStates: cleanBaseStates },
      adminConfig.fleets,
      rng
    );
    const sanitizedFleetLog = sanitizePilotFleetLog(
      rawPilot.fleetLog,
      adminConfig.fleets?.fleetLogSize
    );
    const sanitizedGearTransfers = sanitizePilotGearTransfers(
      rawPilot.gearTransfers
    );
    const sanitizedAdmirals = sanitizePilotAdmiralsState(rawPilot.admirals);
    const sanitizedSecretariesRaw = sanitizePilotSecretaries(
      rawPilot.secretaries
    );
    const sanitizedSecretaries =
      sanitizedSecretariesRaw !== undefined
        ? pruneOrphanSecretaries({
            fleets: sanitizedFleets,
            secretaries: sanitizedSecretariesRaw,
          } as PilotAccount).secretaries
        : undefined;
    const sanitizedIfPoints =
      typeof rawPilot.ifPoints === 'number' &&
      Number.isFinite(rawPilot.ifPoints) &&
      rawPilot.ifPoints >= 0
        ? Math.floor(rawPilot.ifPoints)
        : undefined;
    const sanitizedRaids = sanitizePilotRaids(rawPilot.raids);
    const sanitizedCommanderDebt =
      typeof rawPilot.commanderDebt === 'number' &&
      Number.isFinite(rawPilot.commanderDebt) &&
      rawPilot.commanderDebt > 0
        ? Math.round(rawPilot.commanderDebt)
        : undefined;
    const sanitizedCmdrEscortOrder = sanitizeCmdrEscortOrder(
      rawPilot.cmdrEscortOrder,
      sanitizedFleets.ally
    );
    const sanitizedCmdrEscortShare = sanitizePilotCmdrEscortShare(
      rawPilot.cmdrEscortShare
    );
    const sanitizedCmdrNationSharePct = sanitizePilotCmdrNationSharePct(
      rawPilot.cmdrNationSharePct
    );
    const sanitizedCmdrLoans = sanitizeCommanderLoans(
      rawPilot.cmdrLoans,
      sanitizedFleets.ally
    );
    const sanitizedTaskForces = sanitizeTaskForces(
      rawPilot.taskForces,
      sanitizedFleets.ally
    );
    const validTaskForceIds = new Set(
      (sanitizedTaskForces ?? []).map((tf) => tf.id)
    );
    if (sanitizedFleets.ally.some((f) => f.taskForceId && !validTaskForceIds.has(f.taskForceId))) {
      sanitizedFleets.ally = sanitizedFleets.ally.map((f) => {
        if (!f.taskForceId || validTaskForceIds.has(f.taskForceId)) return f;
        const { taskForceId: _dropped, ...rest } = f;
        return rest;
      });
    }
    const sanitizedLastBattleSectorId =
      typeof rawPilot.lastBattleSectorId === 'string' &&
      rawPilot.lastBattleSectorId.trim().length > 0
        ? rawPilot.lastBattleSectorId.trim()
        : undefined;
    const enemyFactionSeed =
      adminConfig.mapPack?.worldSeed ??
      adminConfig.mapPack?.mapId ??
      pilotNameClean;
    const sanitizedEnemyFaction = sanitizePilotEnemyFaction(
      rawPilot.enemyFaction,
      {
        seed: enemyFactionSeed,
        baseStates: cleanBaseStates,
        nationCfg: adminConfig.nation,
        customName: adminConfig.mapPack?.enemyFactionName,
        month: migratedCampaignMonth,
        rollIfMissing: true,
      }
    );
    const sanitizedEnemyManagers = sanitizePilotEnemyManagers(
      rawPilot.enemyManagers
    );
    const sanitizedIntelMerchant = sanitizePilotIntelMerchant(
      rawPilot.intelMerchant
    );
    const sanitizedWpShopRefreshCount =
      rawPilot.wpShopRefreshCount !== undefined
        ? sanitizeWpShopRefreshCount(rawPilot.wpShopRefreshCount)
        : undefined;
    const sanitizedLastPopReportMonth =
      typeof rawPilot.lastPopReportMonth === 'number' &&
      Number.isFinite(rawPilot.lastPopReportMonth) &&
      rawPilot.lastPopReportMonth >= 0
        ? Math.floor(rawPilot.lastPopReportMonth)
        : Math.floor(
            ((sanitizedWorldClock.worldDay ?? 0) + 1e-9) /
              (adminConfig.worldTime?.daysPerMonth &&
              adminConfig.worldTime.daysPerMonth > 0
                ? adminConfig.worldTime.daysPerMonth
                : 30)
          );
    const sanitizedLastSecurityRolloverMonth =
      typeof rawPilot.lastSecurityRolloverMonth === 'number' &&
      Number.isFinite(rawPilot.lastSecurityRolloverMonth) &&
      rawPilot.lastSecurityRolloverMonth >= 0
        ? Math.floor(rawPilot.lastSecurityRolloverMonth)
        : undefined;
    const sanitizedWorldLevelState = sanitizePilotWorldLevelState(
      rawPilot.worldLevelState
    );
    const sanitizedRookieBoostState = sanitizePilotRookieBoostState(
      rawPilot.rookieBoostState
    );
    const sanitizedGovReport = sanitizePilotGovReport(rawPilot.govReport);
    const sanitizedGovAidState = sanitizePilotGovAidState(rawPilot.govAidState);

    const migratedPilot: PilotAccount = {
      name: pilotNameClean,
      credits: migratedCredits,
      warPoints: Math.max(0, Number(rawPilot.warPoints) || 0),
      ownedOpeningCards,
      inventory: rawInventory,
      warehouse: rawWarehouse,
      worldClock: sanitizedWorldClock,
      gears: sanitizedGears,
      activeGearId: finalActiveGearId,
      unlockedSectorIds: finalUnlockedSectors,
      capturedSectorIds,
      campaignMonth: migratedCampaignMonth,
      baseStates: cleanBaseStates,
      ...(sanitizedSectorSupply ? { sectorSupply: sanitizedSectorSupply } : {}),
      hiredWingman: rawPilot.hiredWingman ?? null,
      engineerShieldBoost: Boolean(rawPilot.engineerShieldBoost),
      activeBonusMission: rawPilot.activeBonusMission ?? null,
      consumables: rawConsumables,
      vouchers: sanitizeOwnedVouchers(rawPilot.vouchers, adminConfig.vouchers),
      ...(Object.keys(sanitizedCards).length > 0 ? { cards: sanitizedCards } : {}),
      ...(Object.keys(sanitizedBuffCards).length > 0
        ? { buffCards: sanitizedBuffCards }
        : {}),
      ...(Object.keys(sanitizedMedals).length > 0
        ? { medals: sanitizedMedals }
        : {}),
      ...(Object.keys(sanitizedActiveBuffs).length > 0
        ? { activeBuffs: sanitizedActiveBuffs }
        : {}),
      ...(sanitizedStarterEventGranted.length > 0
        ? { starterEventGranted: sanitizedStarterEventGranted }
        : {}),
      activeEnchantBonusPct: Math.max(
        0,
        Number(rawPilot.activeEnchantBonusPct) || 0
      ),
      squadFormation,
      formationCustomized,
      pirateIncidents: sanitizedPirateIncidents,
      ...(sanitizedTradeRoutes !== undefined
        ? { tradeRoutes: sanitizedTradeRoutes }
        : {}),
      ...(sanitizedStoryteller !== undefined
        ? { storyteller: sanitizedStoryteller }
        : {}),
      ...(sanitizedWorldFxOps !== undefined && sanitizedWorldFxOps.length > 0
        ? { worldFxOps: sanitizedWorldFxOps }
        : {}),
      ...(sanitizedBaseReinforcements !== undefined &&
      sanitizedBaseReinforcements.length > 0
        ? { baseReinforcements: sanitizedBaseReinforcements }
        : {}),
      ...(autoDeployOrder ? { autoDeployOrder } : {}),
      ...(quotaLeft > 0
        ? { reinforceQuota: { total: quotaTotal, left: quotaLeft } }
        : {}),
      ...(sanitizedCivilForce !== undefined
        ? { civilForce: sanitizedCivilForce }
        : {}),
      ...(sanitizedSupplyConvoys !== undefined
        ? { supplyConvoys: sanitizedSupplyConvoys }
        : {}),
      ...(sanitizedFleetEvents !== undefined
        ? { fleetEvents: sanitizedFleetEvents }
        : {}),
      ...(sanitizedGearShipments !== undefined
        ? { gearShipments: sanitizedGearShipments }
        : {}),
      ...(sanitizedNationGearPriceOverridePct !== undefined
        ? { nationGearPriceOverridePct: sanitizedNationGearPriceOverridePct }
        : {}),
      ...(sanitizedEnemyNationGearPriceOverridePct !== undefined
        ? { enemyNationGearPriceOverridePct: sanitizedEnemyNationGearPriceOverridePct }
        : {}),
      eventState: sanitizePilotEventState(rawPilot.eventState),
      ...(() => {
        const inst = sanitizeEventInstances(rawPilot.eventInstances);
        const cd = sanitizeEventCooldowns(rawPilot.eventCooldowns);
        const ml = sanitizeEventMonthlyLosses(rawPilot.eventMonthlyLosses);
        const lrm =
          typeof rawPilot.eventLastRollMonth === 'number' &&
          Number.isFinite(rawPilot.eventLastRollMonth)
            ? Math.max(0, Math.floor(rawPilot.eventLastRollMonth))
            : undefined;
        const lry =
          typeof rawPilot.eventLastRollYear === 'number' &&
          Number.isFinite(rawPilot.eventLastRollYear)
            ? Math.max(0, Math.floor(rawPilot.eventLastRollYear))
            : undefined;
        const lcm =
          typeof rawPilot.eventLastCouncilMonth === 'number' &&
          Number.isFinite(rawPilot.eventLastCouncilMonth)
            ? Math.max(0, Math.floor(rawPilot.eventLastCouncilMonth))
            : undefined;
        return {
          ...(inst !== undefined ? { eventInstances: inst } : {}),
          ...(cd !== undefined ? { eventCooldowns: cd } : {}),
          ...(ml !== undefined ? { eventMonthlyLosses: ml } : {}),
          ...(lrm !== undefined ? { eventLastRollMonth: lrm } : {}),
          ...(lry !== undefined ? { eventLastRollYear: lry } : {}),
          ...(lcm !== undefined ? { eventLastCouncilMonth: lcm } : {}),
        };
      })(),
      ...(sanitizedNationFund !== undefined
        ? { nationFund: sanitizedNationFund }
        : {}),
      ...(sanitizedNationWp !== undefined
        ? { nationWp: sanitizedNationWp }
        : {}),
      ...(rawPilot.nationInitApplied === true
        ? { nationInitApplied: true }
        : {}),
      coreBuildingsV2Applied: true,
      tramVanTaiV2Applied: true,
      ...(sanitizedWpExchange !== undefined
        ? { wpExchange: sanitizedWpExchange }
        : {}),
      ...(nextWorldNewsAfterPopFix !== undefined
        ? { worldNews: nextWorldNewsAfterPopFix }
        : {}),
      ...(sanitizedManagers !== undefined
        ? { managers: sanitizedManagers }
        : {}),
      ...(sanitizedNationInbox !== undefined
        ? { nationInbox: sanitizedNationInbox }
        : {}),
      ...(sanitizedNationWithdraw !== undefined
        ? { nationWithdraw: sanitizedNationWithdraw }
        : {}),
      ...(sanitizedNationLedger !== undefined
        ? { nationLedger: sanitizedNationLedger }
        : {}),
      ...(sanitizedNationPolicies !== undefined
        ? { nationPolicies: sanitizedNationPolicies }
        : {}),
      ...(sanitizedNationBuffs !== undefined
        ? { nationBuffs: sanitizedNationBuffs }
        : {}),
      ...(sanitizedRevengeStreak !== undefined
        ? { revengeStreak: sanitizedRevengeStreak }
        : {}),
      ...(sanitizedCapitalGuardians !== undefined
        ? { capitalGuardians: sanitizedCapitalGuardians }
        : {}),
      fleets: sanitizedFleets,
      ...(sanitizedFleetLog !== undefined ? { fleetLog: sanitizedFleetLog } : {}),
      ...(sanitizedGearTransfers !== undefined
        ? { gearTransfers: sanitizedGearTransfers }
        : {}),
      ...(sanitizedAdmirals !== undefined
        ? { admirals: sanitizedAdmirals }
        : {}),
      ...(sanitizedSecretaries !== undefined
        ? { secretaries: sanitizedSecretaries }
        : {}),
      ...(sanitizedIfPoints !== undefined
        ? { ifPoints: sanitizedIfPoints }
        : {}),
      ...(sanitizedRaids !== undefined ? { raids: sanitizedRaids } : {}),
      ...(sanitizedLastBattleSectorId !== undefined
        ? { lastBattleSectorId: sanitizedLastBattleSectorId }
        : {}),
      ...(sanitizedGovReport !== undefined
        ? { govReport: sanitizedGovReport }
        : {}),
      ...(sanitizedGovAidState !== undefined
        ? { govAidState: sanitizedGovAidState }
        : {}),
      ...(sanitizedCommanderDebt !== undefined
        ? { commanderDebt: sanitizedCommanderDebt }
        : {}),
      ...(sanitizedCmdrEscortOrder !== undefined
        ? { cmdrEscortOrder: sanitizedCmdrEscortOrder }
        : {}),
      ...(sanitizedCmdrEscortShare !== undefined
        ? { cmdrEscortShare: sanitizedCmdrEscortShare }
        : {}),
      ...(sanitizedCmdrNationSharePct !== undefined
        ? { cmdrNationSharePct: sanitizedCmdrNationSharePct }
        : {}),
      ...(sanitizedCmdrLoans !== undefined
        ? { cmdrLoans: sanitizedCmdrLoans }
        : {}),
      ...(sanitizedTaskForces !== undefined
        ? { taskForces: sanitizedTaskForces }
        : {}),
      ...(sanitizedEnemyFaction !== undefined
        ? { enemyFaction: sanitizedEnemyFaction }
        : {}),
      ...(sanitizedNationForceCommit !== undefined
        ? { nationForceCommit: sanitizedNationForceCommit }
        : {}),
      ...(sanitizedEnemyManagers !== undefined
        ? { enemyManagers: sanitizedEnemyManagers }
        : {}),
      ...(sanitizedIntelMerchant !== undefined
        ? { intelMerchant: sanitizedIntelMerchant }
        : {}),
      ...(sanitizedWpShopRefreshCount !== undefined
        ? { wpShopRefreshCount: sanitizedWpShopRefreshCount }
        : {}),
      popFixV1Applied: true,
      ...(sanitizedLastPopReportMonth > 0
        ? { lastPopReportMonth: sanitizedLastPopReportMonth }
        : {}),
      ...(sanitizedLastSecurityRolloverMonth !== undefined
        ? { lastSecurityRolloverMonth: sanitizedLastSecurityRolloverMonth }
        : {}),
      ...(sanitizedWorldLevelState !== undefined
        ? { worldLevelState: sanitizedWorldLevelState }
        : {}),
      ...(sanitizedRookieBoostState !== undefined
        ? { rookieBoostState: sanitizedRookieBoostState }
        : {}),
      ...(() => {
        const cleanAutoRuns = sanitizeAutoRuns(rawPilot.autoRuns);
        return cleanAutoRuns ? { autoRuns: cleanAutoRuns } : {};
      })(),
      ...(() => {
        const rawRes = rawPilot.residents;
        if (!rawRes || typeof rawRes !== 'object') return {};
        const src = rawRes as Partial<PilotResidentsState>;
        const rawTransit = Array.isArray(src.transit) ? src.transit : [];
        const transit: ResidentTransitEntry[] = [];
        for (const item of rawTransit) {
          if (!item || typeof item !== 'object') continue;
          const e = item as Partial<ResidentTransitEntry>;
          const faction = e.faction === 'hostile' ? 'hostile' : 'allied';
          const from = typeof e.from === 'string' ? e.from : '';
          const to = typeof e.to === 'string' ? e.to : '';
          const count =
            typeof e.count === 'number' && Number.isFinite(e.count)
              ? Math.max(0, Math.floor(e.count))
              : 0;
          const arriveDay =
            typeof e.arriveDay === 'number' && Number.isFinite(e.arriveDay)
              ? Math.max(0, Math.floor(e.arriveDay))
              : 0;
          const kind =
            e.kind === 'refugee' || e.kind === 'relocate' || e.kind === 'migrate'
              ? e.kind
              : 'migrate';
          if (!to || count <= 0) continue;
          transit.push({
            faction,
            from,
            to,
            count,
            arriveDay,
            kind,
            ...(e.redirected === true ? { redirected: true } : {}),
            ...(typeof e.relayFinalTo === 'string' && e.relayFinalTo.length > 0
              ? { relayFinalTo: e.relayFinalTo }
              : {}),
            ...(typeof e.relayNextDays === 'number' &&
            Number.isFinite(e.relayNextDays) &&
            e.relayNextDays > 0
              ? { relayNextDays: Math.floor(e.relayNextDays) }
              : {}),
            ...(typeof e.relayOrderId === 'string' && e.relayOrderId.length > 0
              ? { relayOrderId: e.relayOrderId }
              : {}),
          });
        }
        const repSrc =
          src.reputation && typeof src.reputation === 'object'
            ? (src.reputation as { allied?: unknown; hostile?: unknown })
            : {};
        const clampRep = (v: unknown) =>
          typeof v === 'number' && Number.isFinite(v)
            ? Math.max(-100, Math.min(100, v))
            : 0;
        const carryOut: Record<string, number> = {};
        if (src.outsideRefugeeCarry && typeof src.outsideRefugeeCarry === 'object') {
          for (const [k, v] of Object.entries(src.outsideRefugeeCarry)) {
            if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
              carryOut[k] = v;
            }
          }
        }
        const cleanPair = (p: unknown): { allied: number; hostile: number } | undefined => {
          if (!p || typeof p !== 'object') return undefined;
          const o = p as { allied?: unknown; hostile?: unknown };
          const a = typeof o.allied === 'number' && Number.isFinite(o.allied) ? Math.max(0, Math.floor(o.allied)) : 0;
          const h = typeof o.hostile === 'number' && Number.isFinite(o.hostile) ? Math.max(0, Math.floor(o.hostile)) : 0;
          return a > 0 || h > 0 ? { allied: a, hostile: h } : undefined;
        };
        const refusedMonth = cleanPair(src.refusedMonth);
        const leftMapMonth = cleanPair(src.leftMapMonth);

        const cleanOrders: RelocationOrder[] = [];
        if (Array.isArray(src.orders)) {
          for (const rawOrd of src.orders) {
            if (!rawOrd || typeof rawOrd !== 'object') continue;
            const o = rawOrd as Partial<RelocationOrder>;
            if (
              typeof o.id !== 'string' ||
              !o.id ||
              typeof o.from !== 'string' ||
              !o.from ||
              typeof o.to !== 'string' ||
              !o.to
            ) {
              continue;
            }
            const oFaction = o.faction === 'hostile' ? 'hostile' : 'allied';
            const oBy = o.by === 'bo_an_dan' ? 'bo_an_dan' : 'chi_huy';
            const oStatus =
              o.status === 'done' || o.status === 'cancelled' || o.status === 'active'
                ? o.status
                : 'active';
            const oLegs: RelocationOrderLeg[] = Array.isArray(o.legs)
              ? o.legs
                  .filter(
                    (l): l is RelocationOrderLeg =>
                      Boolean(l && typeof l === 'object' && typeof l.from === 'string' && typeof l.to === 'string')
                  )
                  .map((l) => ({
                    from: l.from,
                    to: l.to,
                    kind:
                      l.kind === 'gate' || l.kind === 'subgate' || l.kind === 'flight'
                        ? l.kind
                        : 'flight',
                    days:
                      typeof l.days === 'number' && Number.isFinite(l.days)
                        ? Math.max(0, Math.floor(l.days))
                        : 1,
                    ...(l.piratePenalty === true ? { piratePenalty: true } : {}),
                    ...(l.dangerPenalty === true ? { dangerPenalty: true } : {}),
                    ...(typeof l.segmentIndex === 'number' && Number.isFinite(l.segmentIndex)
                      ? { segmentIndex: Math.floor(l.segmentIndex) }
                      : {}),
                  }))
              : [];
            const oLent: RelocationLentFleetRecord[] = Array.isArray(o.lentFleets)
              ? o.lentFleets
                  .filter(
                    (lf): lf is RelocationLentFleetRecord =>
                      Boolean(lf && typeof lf === 'object' && typeof lf.lenderId === 'string' && lf.lenderId)
                  )
                  .map((lf) => ({
                    lenderId: lf.lenderId,
                    count: Math.max(0, Math.floor(Number(lf.count) || 0)),
                    arriveOriginDay: Math.max(0, Math.floor(Number(lf.arriveOriginDay) || 0)),
                    returnHomeDay: Math.max(0, Math.floor(Number(lf.returnHomeDay) || 0)),
                  }))
                  .filter((lf) => lf.count > 0)
              : [];
            cleanOrders.push({
              id: o.id,
              faction: oFaction,
              from: o.from,
              to: o.to,
              ...(typeof o.relayVia === 'string' && o.relayVia ? { relayVia: o.relayVia } : {}),
              legs: oLegs,
              routeDays: Math.max(1, Math.floor(Number(o.routeDays) || 1)),
              ...(typeof o.relaySecondLegDays === 'number' && Number.isFinite(o.relaySecondLegDays)
                ? { relaySecondLegDays: Math.max(1, Math.floor(o.relaySecondLegDays)) }
                : {}),
              fleets: Math.max(1, Math.floor(Number(o.fleets) || 1)),
              ...(typeof o.relayFleets === 'number' && Number.isFinite(o.relayFleets)
                ? { relayFleets: Math.max(0, Math.floor(o.relayFleets)) }
                : {}),
              days: Math.max(1, Math.floor(Number(o.days) || 1)),
              ...(typeof o.daysDone === 'number' && Number.isFinite(o.daysDone)
                ? { daysDone: Math.max(0, Math.floor(o.daysDone)) }
                : {}),
              startDay: Math.max(0, Math.floor(Number(o.startDay) || 0)),
              endDay: Math.max(0, Math.floor(Number(o.endDay) || 0)),
              by: oBy,
              status: oStatus,
              ...(typeof o.movedTotal === 'number' && Number.isFinite(o.movedTotal)
                ? { movedTotal: Math.max(0, Math.floor(o.movedTotal)) }
                : {}),
              ...(typeof o.moverCarry === 'number' && Number.isFinite(o.moverCarry)
                ? { moverCarry: Math.max(0, o.moverCarry) }
                : {}),
              ...(oLent.length > 0 ? { lentFleets: oLent } : {}),
            });
          }
        }

        const VALID_LOG_KINDS: ReadonlySet<ResidentsLogKind> = new Set([
          'settle',
          'relocate',
          'refugee',
          'camp',
          'policy',
          'fleet',
        ]);
        const cleanLog: ResidentsLogEntry[] = [];
        if (Array.isArray(src.log)) {
          for (const rawL of src.log) {
            if (!rawL || typeof rawL !== 'object') continue;
            const le = rawL as Partial<ResidentsLogEntry>;
            if (typeof le.sectorId !== 'string' || !le.sectorId) continue;
            if (!le.kind || !VALID_LOG_KINDS.has(le.kind)) continue;
            cleanLog.push({
              day: Math.max(0, Math.floor(Number(le.day) || 0)),
              faction: le.faction === 'hostile' ? 'hostile' : 'allied',
              kind: le.kind,
              sectorId: le.sectorId,
              ...(typeof le.otherId === 'string' && le.otherId ? { otherId: le.otherId } : {}),
              n: Math.max(0, Math.floor(Number(le.n) || 0)),
            });
          }
        }
        const trimmedLog = cleanLog.length > 100 ? cleanLog.slice(-100) : cleanLog;

        const cleanResidents: PilotResidentsState = {
          transit,
          reputation: {
            allied: clampRep(repSrc.allied),
            hostile: clampRep(repSrc.hostile),
          },
          ...(Object.keys(carryOut).length > 0 ? { outsideRefugeeCarry: carryOut } : {}),
          ...(refusedMonth ? { refusedMonth } : {}),
          ...(leftMapMonth ? { leftMapMonth } : {}),
          ...(cleanOrders.length > 0 ? { orders: cleanOrders } : {}),
          ...(typeof src.ministryAuto === 'boolean' ? { ministryAuto: src.ministryAuto } : {}),
          ...(trimmedLog.length > 0 ? { log: trimmedLog } : {}),
        };
        return { residents: cleanResidents };
      })(),
    };

    const rawFleetsObj =
      rawPilot.fleets && typeof rawPilot.fleets === 'object'
        ? (rawPilot.fleets as { commanderInit?: unknown })
        : null;
    const newlyGrantedCommanderFleets =
      sanitizedFleets.commanderInit === true &&
      rawFleetsObj?.commanderInit !== true;
    const migratedPilotWithAdmirals =
      rawPilot.admirals === undefined || newlyGrantedCommanderFleets
        ? ensureStartingFleetAdmirals(migratedPilot, adminConfig, rng)
        : migratedPilot;
    const migratedPilotWithEscort = ensureCommanderEscortInit(
      migratedPilotWithAdmirals,
      adminConfig.fleets
    );

    const migratedWithStarter =
      version < 9 && adminConfig.starterSet?.enabled
        ? fillEmptyStarterSlotsForPilot(
            migratedPilotWithEscort,
            adminConfig.starterSet,
            rng
          ).pilot
        : migratedPilotWithEscort;
    const finalMigratedPilot = ensureIdle(
      migratedWithStarter,
      adminConfig.pirates,
      rng,
      adminConfig
    );

    const rawWpOffers: WpMarketOffer[] = Array.isArray(raw.wpMarketOffers)
      ? (raw.wpMarketOffers as WpMarketOffer[]).filter(
          (o) => Boolean(o && typeof o === 'object' && typeof o.id === 'string')
        )
      : [];

    const hasAvailableShopStock = rawShop.some((it) => !it.soldOut);

    const migratedSupplyShopStock = Array.isArray(raw.supplyShopStock)
      ? sanitizeSupplyShopStock(raw.supplyShopStock, adminConfig)
      : generateSupplyShopStock(
          getMaxGearLevel(finalMigratedPilot),
          adminConfig,
          SUPPLY_TEMPLATES,
          rng
        );
    const sanitizedSupplyShopStockWp = Array.isArray(raw.supplyShopStockWp)
      ? sanitizeSupplyShopStockWp(raw.supplyShopStockWp, adminConfig)
      : [];
    const migratedSupplyShopStockWp =
      sanitizedSupplyShopStockWp.length > 0
        ? sanitizedSupplyShopStockWp
        : generateSupplyShopStockWp(
            getMaxGearLevel(finalMigratedPilot),
            adminConfig,
            migratedSupplyShopStock.length,
            SUPPLY_TEMPLATES,
            rng
          );

    const sanitizedVoucherShopStockWp =
      version >= 15 && Array.isArray(raw.voucherShopStockWp)
        ? sanitizeVoucherShopStockWp(raw.voucherShopStockWp, adminConfig.vouchers)
        : [];
    const migratedVoucherShopStockWp =
      version < 15
        ? []
        : sanitizedVoucherShopStockWp.length > 0
          ? sanitizedVoucherShopStockWp
          : rollVoucherShopStockWp(adminConfig.vouchers, rng);

    const migratedCardShopStockWp = Array.isArray(raw.cardShopStockWp)
      ? sanitizeCardShopStock(
          raw.cardShopStockWp,
          finalMigratedPilot.ownedOpeningCards,
          adminConfig
        )
      : rollCardShopStock(
          finalMigratedPilot.ownedOpeningCards,
          adminConfig,
          rng
        );

    const migratedCardChestStockWp = Array.isArray(raw.cardChestStockWp)
      ? sanitizeCardChestStock(
          raw.cardChestStockWp,
          finalMigratedPilot.ownedOpeningCards,
          adminConfig
        )
      : rollCardChestStock(
          finalMigratedPilot.ownedOpeningCards,
          adminConfig,
          rng
        );

    const migratedCrateShopStockWp = Array.isArray(raw.crateShopStockWp)
      ? sanitizeCrateShopStock(raw.crateShopStockWp, adminConfig)
      : [];
    const migratedCrateShopStockCredit = Array.isArray(raw.crateShopStockCredit)
      ? sanitizeCrateShopStock(raw.crateShopStockCredit, adminConfig)
      : [];
    const migratedValueCardStockCredit = Array.isArray(raw.valueCardStockCredit)
      ? sanitizeValueCardStock(raw.valueCardStockCredit, adminConfig, 'credit')
      : rollValueCardStock('credit', adminConfig, adminConfig, rng);
    const migratedValueCardStockWp = Array.isArray(raw.valueCardStockWp)
      ? sanitizeValueCardStock(raw.valueCardStockWp, adminConfig, 'wp')
      : rollValueCardStock('wp', adminConfig, adminConfig, rng);
    const migratedBlackMarketOffer = sanitizeBlackMarketMedalOffer(
      raw.blackMarketOffer
    );

    const v14State: PersistedCampaignState = {
      pilot: finalMigratedPilot,
      shopStock:
        rawShop.length > 0 && hasAvailableShopStock
          ? rawShop
          : generateCategorizedShopStock(
              activeGearLevel,
              buildShopOptionsFromState(finalMigratedPilot, adminConfig),
              rng
            ),
      supplyShopStock: migratedSupplyShopStock,
      supplyShopStockWp: migratedSupplyShopStockWp,
      voucherShopStockWp: migratedVoucherShopStockWp,
      valueCardStockCredit: migratedValueCardStockCredit,
      valueCardStockWp: migratedValueCardStockWp,
      cardShopStockWp: migratedCardShopStockWp,
      cardChestStockWp: migratedCardChestStockWp,
      crateShopStockWp: migratedCrateShopStockWp,
      crateShopStockCredit: migratedCrateShopStockCredit,
      blackMarketOffer: migratedBlackMarketOffer,
      supplyShopRefresh: sanitizeSupplyShopRefresh(raw.supplyShopRefresh),
      wpMarketOffers:
        rawWpOffers.length > 0
          ? rawWpOffers
          : generateWpMarketOffers(
              { shipyardBonus: hasOperationalShipyard(finalMigratedPilot), adminConfig },
              rng
            ),
      battlesUntilRestock,
      inventoryFilterState,
      quickSellConfig,
      selectedSectorId,
      hasSaveData,
      muted,
      battleSpeed,
      skipAnimations,
      battleViewMode,
      language,
      adminConfig,
    };
    const v15State =
      version < 15 ? migrateV14ToV15(v14State, raw, rng) : v14State;
    return version < 16 ? migrateV15ToV16(v15State, raw) : v15State;
  }

  // Case B: Legacy v1 / v2 / v3 save (`raw.player`) -> migrate into v5 per-Gear model!
  const legacyPlayer = (raw.player ?? {}) as Record<string, unknown>;
  const legacyClass: MechClassId = VALID_CLASSES.has(
    legacyPlayer.classId as MechClassId
  )
    ? (legacyPlayer.classId as MechClassId)
    : 'striker';

  const migratedInventory: ItemInstance[] = [];
  const equippedIds = { ...EMPTY_EQUIPPED_SLOT_IDS };

  if (legacyPlayer.equipped && typeof legacyPlayer.equipped === 'object') {
    const eqMap = legacyPlayer.equipped as Record<string, unknown>;
    for (const slot of EQUIPMENT_SLOTS) {
      const converted = convertLegacyItemInstance(
        eqMap[slot],
        rng,
        adminConfig.itemLevels
      );
      if (converted && converted.slot === slot) {
        if (
          !converted.classRestriction ||
          converted.classRestriction === legacyClass
        ) {
          migratedInventory.push(converted);
          equippedIds[slot] = converted.instanceId;
        } else {
          migratedInventory.push(converted);
        }
      }
    }
  }

  if (Array.isArray(legacyPlayer.inventory)) {
    for (const item of legacyPlayer.inventory) {
      const converted = convertLegacyItemInstance(
        item,
        rng,
        adminConfig.itemLevels
      );
      if (converted) {
        migratedInventory.push(converted);
      }
    }
  }

  const gears = {} as Record<MechClassId, GearUnit>;
  for (const cls of MECH_CLASS_LIST) {
    if (cls.id === legacyClass) {
      const legacyGearLv = Math.max(
        1,
        Math.floor(Number(legacyPlayer.level) || 1)
      );
      const { skillLevels, equippedSkillBar, equippedPassives } =
        sanitizeGearSkills(
          cls.id,
          undefined,
          undefined,
          undefined,
          legacyGearLv,
          adminConfig.passiveSlots,
          true
        );
      gears[cls.id] = {
        classId: cls.id,
        owned: true,
        level: legacyGearLv,
        exp: Math.max(0, Number(legacyPlayer.exp) || 0),
        unspentPoints: Math.max(
          0,
          Number(legacyPlayer.unspentPoints) ?? BALANCE_CONFIG.initialStatPoints
        ),
        allocatedPoints: {
          ...EMPTY_STAT_BLOCK,
          ...((legacyPlayer.allocatedPoints as Record<string, number>) ?? {}),
        },
        equipped: equippedIds,
        skillLevels,
        equippedSkillBar,
        equippedPassives,
        supplyLoadout: [],
        extenders: sanitizeGearExtenders(null),
        tactics: createDefaultTacticsForClass(cls.id),
        battlesWon: Math.max(0, Number(legacyPlayer.battlesWon) || 0),
        battlesFought: Math.max(0, Number(legacyPlayer.battlesFought) || 0),
      };
    } else {
      gears[cls.id] = createDefaultGearUnit(cls.id, false);
    }
  }

  const migratedLevel = gears[legacyClass].level;
  const mapNodes = getMapNodes();
  const nonAlliedNodes = mapNodes.filter((n) => n.initialFaction !== 'allied');
  const alliedNodeIds = mapNodes
    .filter((n) => n.initialFaction === 'allied')
    .map((n) => n.id);
  const firstAlliedId = alliedNodeIds[0] ?? getFirstAlliedNodeId();
  const unlockedSectorIds = [getDefaultSelectedNodeId()];
  if (gears[legacyClass].battlesWon >= 1 && (nonAlliedNodes[1] ?? mapNodes[1])) {
    unlockedSectorIds.push((nonAlliedNodes[1] ?? mapNodes[1]).id);
  }
  if (gears[legacyClass].battlesWon >= 3 && (nonAlliedNodes[2] ?? mapNodes[2])) {
    unlockedSectorIds.push((nonAlliedNodes[2] ?? mapNodes[2]).id);
  }

  const legacyPilot: PilotAccount = {
    name:
      typeof legacyPlayer.name === 'string' &&
      legacyPlayer.name.trim().length > 0
        ? legacyPlayer.name.slice(0, 18)
        : 'Vance',
    credits: Math.max(
      0,
      Number(legacyPlayer.credits) ?? BALANCE_CONFIG.startingCredits
    ),
    warPoints: 0,
    ownedOpeningCards: [],
    inventory: migratedInventory,
    warehouse: [],
    worldClock: createDefaultWorldClock(),
    gears,
    activeGearId: legacyClass,
    unlockedSectorIds: Array.from(
      new Set([
        ...unlockedSectorIds,
        firstAlliedId,
        ...neighbours(firstAlliedId),
      ])
    ),
    capturedSectorIds:
      alliedNodeIds.length > 0 ? alliedNodeIds : [firstAlliedId],
    campaignMonth: 1,
    baseStates: createInitialBaseStates(),
    hiredWingman: null,
    engineerShieldBoost: false,
    activeBonusMission: null,
    consumables: [],
    vouchers: {},
    activeEnchantBonusPct: 0,
    squadFormation: createDefaultSquadFormation(
      typeof legacyPlayer.name === 'string' &&
        legacyPlayer.name.trim().length > 0
        ? legacyPlayer.name.slice(0, 18)
        : 'Vance',
      legacyClass,
      adminConfig.formation
    ),
    formationCustomized: false,
    pirateIncidents: [],
    popFixV1Applied: true,
  };

  const finalLegacyPilot =
    version < 9 && adminConfig.starterSet?.enabled
      ? fillEmptyStarterSlotsForPilot(
          legacyPilot,
          adminConfig.starterSet,
          rng
        ).pilot
      : legacyPilot;

  const legacySupplyShopStock = generateSupplyShopStock(
    getMaxGearLevel(finalLegacyPilot),
    adminConfig,
    SUPPLY_TEMPLATES,
    rng
  );
  const legacySupplyShopStockWp = generateSupplyShopStockWp(
    getMaxGearLevel(finalLegacyPilot),
    adminConfig,
    legacySupplyShopStock.length,
    SUPPLY_TEMPLATES,
    rng
  );

  const legacyCardStocks = rollCardShopStocks(
    finalLegacyPilot.ownedOpeningCards,
    adminConfig,
    rng
  );
  const legacyV14State: PersistedCampaignState = {
    pilot: finalLegacyPilot,
    shopStock: generateCategorizedShopStock(
      migratedLevel,
      buildShopOptionsFromState(finalLegacyPilot, adminConfig),
      rng
    ),
    supplyShopStock: legacySupplyShopStock,
    supplyShopStockWp: legacySupplyShopStockWp,
    voucherShopStockWp: rollVoucherShopStockWp(adminConfig.vouchers, rng),
    valueCardStockCredit: rollValueCardStock('credit', adminConfig, adminConfig, rng),
    valueCardStockWp: rollValueCardStock('wp', adminConfig, adminConfig, rng),
    cardShopStockWp: legacyCardStocks.cardShopStockWp,
    cardChestStockWp: legacyCardStocks.cardChestStockWp,
    crateShopStockWp: [],
    crateShopStockCredit: [],
    blackMarketOffer: null,
    supplyShopRefresh: sanitizeSupplyShopRefresh(raw.supplyShopRefresh),
    wpMarketOffers: generateWpMarketOffers(
      { shipyardBonus: hasOperationalShipyard(finalLegacyPilot), adminConfig },
      rng
    ),
    battlesUntilRestock,
    inventoryFilterState,
    quickSellConfig,
    selectedSectorId,
    hasSaveData: hasSaveData || gears[legacyClass].battlesFought > 0,
    muted,
    battleSpeed,
    skipAnimations,
    battleViewMode,
    language,
    adminConfig,
  };
  const legacyV15State = migrateV14ToV15(legacyV14State, raw, rng);
  return migrateV15ToV16(legacyV15State, raw);
}
