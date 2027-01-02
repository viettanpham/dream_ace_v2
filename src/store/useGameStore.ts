import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getEffectiveOnlineConfigOverride } from '../engine/configCloud';
import { canAccessAdminCp, isPublicBuild } from '../lib/firebase';
import { isServerMode } from '../lib/serverMode';
import {
  autoDeployAll,
  type AutoDeployAllResult,
  type AutoDeployKind,
} from '../engine/autoDeployAll';
import {
  approveReinforceRequests,
  type ApproveReinforceRequestsResult,
} from '../engine/baseReinforce';
import {
  adjustCatchUpStepDays,
  CATCH_UP_DEFAULT_STEP_DAYS,
  CATCH_UP_EXIT_MS,
  CATCH_UP_MIN_HOLD_BEFORE_EXIT_MS,
  computeNextCatchUpStepMs,
  estimateMissedWorldDays,
  waitCatchUpFrame,
  waitCatchUpMs,
  type WorldCatchUpProgress,
  type WorldCatchUpRunResult,
} from '../engine/worldCatchUp';
import {
  getHubForTab,
  resolveHubTargetTab,
  type HubId,
} from '../utils/hubNav';
import {
  BALANCE_CONFIG,
  getEffectiveSkillMaxLevel,
  getGarageUnlockCost,
  getMaxLevel,
  getUnlockedActiveSlots,
  getUnlockedPassiveSlots,
  sanitizeActiveSlotsConfig,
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
  setRuntimeMaxLevel,
} from '../data/balance';
import {
  getBuffCardId,
  getBuffCardPercent,
  parseBuffCardId,
  sanitizeBuffCardsConfig,
  sanitizePilotActiveBuffs,
  sanitizePilotBuffCards,
} from '../data/buffCards';
import {
  decrementActiveBuffsAfterBattle,
  grantBuffCardToPilot,
  sanitizeNpcBuffCardsConfig,
  useBuffCard as useBuffCardEngine,
  type UseBuffCardResult,
} from '../engine/buffCards';
import { displayUnitName } from '../engine/statusEngine';
import {
  applyEventModifiersToBattleRewards,
  decrementCombatEventsAfterBattle,
  sanitizeEventCaps,
  sanitizeEventTimezone,
  sanitizeGameEvents,
  skipEventForPilot,
} from '../engine/events';
import { BATTLE_KIND_RULES } from '../data/battleKinds';
import type { RosterGroup } from '../data/characterRoster';
import { sanitizeAutoEquipConfig } from '../data/autoEquipConfig';
import { EMPTY_STAT_BLOCK, MECH_CLASS_LIST } from '../data/classes';
import { EQUIPMENT_SLOTS, SHOP_CONFIG } from '../data/items';
import {
  createInitialBaseStates,
  getDefaultSelectedNodeId,
  getMapNodeById,
  getMapNodes,
  MAP_LANES,
  sanitizeMapPack,
  setActiveMapPack,
  validateMapPack,
} from '../data/maps';
import { SHOP_STOCK_CONFIG } from '../data/shopConfig';
import { sanitizeStarterSetConfig } from '../data/starterConfig';
import { getSupplyTemplateById, SUPPLY_TEMPLATES } from '../data/consumables';
import {
  getVoucherById,
  getVoucherPriceWp,
  sanitizeVoucherShopStockWp,
} from '../data/vouchers';
import {
  getOpeningCardsList,
  getSkillById,
  sanitizeSkillMods,
  sanitizeSkillTiersConfig,
} from '../data/skills';
import {
  calculateBattleRewards,
  chooseAiDecision,
  clearRevealedFlags,
  computeFluxBattlePressure,
  applyChiVienArrivals,
  createInitialBattleState,
  createRoundHpSnapshot,
  getMaxAffordableFluxCount,
  getValidEnemyTargets,
  pickFluxCount,
  reconcileRemainingTurnOrder,
  resolveMultiStepTurn,
  resolveUnitAction,
  sortTurnOrder,
} from '../engine/combat';
import { togglePrestageSpareGear } from '../engine/gearRecovery';
import {
  applyAutoEquipPlan,
  buildAutoEquipPlan,
  undoAutoEquipSnapshot,
} from '../engine/autoEquip';
import {
  applyBattleFund,
  applyEnemyBattleFund,
  applyExchangeNationWp,
} from '../engine/battleFund';
import {
  applyPurchaseTax,
  setBaseTax as applySetBaseTax,
  setBaseTaxAuto as applySetBaseTaxAuto,
  setBaseWelfare as applySetBaseWelfare,
  setBaseWelfareAuto as applySetBaseWelfareAuto,
  type SetBaseTaxAutoResult,
  type SetBaseTaxResult,
  type SetBaseWelfareResult,
} from '../engine/baseJobs';
import {
  exchangeAtMarket as applyExchangeAtMarket,
  type MarketAsset,
  type MarketExchangeResult,
} from '../engine/nanoMaterial';
import {
  setRefugeePolicy as applySetRefugeePolicy,
  setRefugeePolicyAuto as applySetRefugeePolicyAuto,
} from '../engine/residentMigration';
import {
  setCampShare as applySetCampShare,
  transferSocialToBaseFund as applyTransferSocialToBaseFund,
  type TransferSocialFundResult,
} from '../engine/refugeeCamp';
import {
  startCampaign as applyStartSocialFundCampaign,
  type StartCampaignResult,
} from '../engine/socialFundCampaign';
import {
  fireCruiseMissile as applyFireCruiseMissile,
  type CruiseLaunchResult,
} from '../engine/cruiseMissile';
import {
  cancelRelocationOrder as applyCancelRelocationOrder,
  createRelocationOrder as applyCreateRelocationOrder,
  requestFleetLoan as applyRequestFleetLoan,
  setMinistryAuto as applySetMinistryAuto,
  type CreateRelocationOrderResult,
  type FleetLoanResult,
} from '../engine/relocation';
import {
  applyVoucherRefund,
  computeDefeatExpPenalty,
  computeRepairFee,
  computeRetreatPenalty,
  getBattleSummaryCharges,
} from '../engine/battlePenalty';
import {
  sanitizeBattleSizeOverride,
  sanitizeMaxUnitsPerSide,
  sanitizeReinforcementsConfig,
  sanitizeRewardSoftCapUnits,
  sanitizeSectorSizeRanges,
} from '../engine/battleSize';
import { isUnitStunned, sanitizeStunConfig } from '../engine/stunConfig';
import {
  evaluateTurnPhaseAfterAction,
  sanitizeTurnPhaseConfig,
} from '../engine/turnPhase';
import { sanitizePrestageConfig } from '../engine/prestage';
import { LIDAR_SKILL_ID, pickLidarCast } from '../engine/lidarAuto';
import {
  FLUX_SKILL_ID,
  pickFluxAutoCount,
  sanitizeFluxAutoConfig,
} from '../engine/fluxAuto';
import {
  advanceBaseLifeToDay,
  applySecurityJump,
  initBaseLife,
  recordSecurityEvent,
} from '../engine/baseLife';
import {
  cancelCivilOpening as cancelCivilOpeningEngine,
  moveCivilForce as moveCivilForceEngine,
  postCivilOpening as postCivilOpeningEngine,
  raiseCivilOpeningWage as raiseCivilOpeningWageEngine,
  setBaseCivilAutoRecruit as setBaseCivilAutoRecruitEngine,
  setBaseCivilWage as setBaseCivilWageEngine,
} from '../engine/civilForce';
import { setBaseCivilForceCommitRow as setBaseCivilForceCommitRowEngine } from '../engine/forceCommit';
import {
  getBaseEffectivePopCap,
  getCapitalMkFloor,
} from '../engine/capitalScale';
import {
  advanceAutoRunsToWorldDay,
  cancelAutoRunForJoin,
  setBaseAutoOrder,
  startAutoMissionRun,
  type AutoMissionRef,
  type StartAutoRunResult,
} from '../engine/autoMissions';
import {
  cancelSelfRunsForManualBattle,
  setFleetSelfFight as applySetFleetSelfFight,
} from '../engine/fleetSelfFight';
import {
  buyBaseSupply as applyBuyBaseSupply,
  hireBaseSupport,
  recruitBaseGarrison,
  transferCommanderCreditsToNation,
  transferNationToBase as applyTransferNationToBase,
  type BaseEconomyActionResult,
  type BaseEconomyPayer,
  type TransferNationToBaseResult,
} from '../engine/baseEconomy';
import {
  cancelBaseBuild,
  startBaseBuild,
  type BaseBuildActionResult,
} from '../engine/baseBuildingsEngine';
import {
  applyMissionBattleWin,
  registerMissionBattleSourceProvider,
  scoutMissionAtBase,
  type ScoutMissionResult,
} from '../engine/baseMissions';
import type { BaseGovManualPolicyId, BuildingJobGroup } from '../types/game';
import { computeManualOverrideUntilDay } from '../engine/baseGovernment';
import {
  sanitizeAutoBuildPolicyConfig,
  sanitizeBaseLifeConfig,
} from '../engine/baseLifeConfig';
import { sanitizeBaseTypesConfig } from '../engine/baseTypes';
import {
  addBaseBuffEvent,
  getBaseBuffMods,
  resolvePlayerBattleHolderOutcome,
  sanitizeBaseBuffsConfig,
} from '../engine/baseBuffs';
import {
  applyTakeoverRepairStep,
  type TakeoverRepairResult,
} from '../engine/baseCapture';
import {
  sanitizeNationConfig,
  sanitizeNationInitConfig,
} from '../engine/nationConfig';
import {
  getRevengeBattleBonus,
  isCapitalSector,
  recordCapitalDefenceBattle,
  recordCommanderBattleRevenge,
  sanitizeNationBuffsConfig,
} from '../engine/nationBuffs';
import {
  onCapitalDefenseRoundStart,
  sanitizeCapitalDefenseConfig,
} from '../engine/capitalDefense';
import {
  applyPostBattleCapitalGuardianState,
  getCapitalGuardianUnitName,
  grantGuardianReward,
  sanitizeCapitalGuardianConfig,
  syncGuardianOverlordModes,
  type GrantGuardianRewardResult,
} from '../engine/capitalGuardian';
import {
  createInitialPilotFleets,
  ensureCommanderEscortInit,
  hireNationalGear as applyHireNationalGear,
  markFleetsInBattle,
  releaseFleetsWithoutBattle,
  sanitizeCommanderFleetsConfig,
  sanitizeFleetsConfig,
  settlePostBattleFleetLosses,
  type HireNationalGearResult,
} from '../engine/fleets';
import {
  recallLoan as applyRecallCommanderLoan,
  type CommanderLoanActionResult,
} from '../engine/fleetSupport';
import { sanitizeTravelConfig } from '../engine/travel';
import {
  ensureStartingFleetAdmirals,
  recordBattleOutcomeForAdmirals,
  sanitizeAdmiralsConfig,
} from '../engine/admirals';
import { refreshBaseEffects } from '../engine/baseEffects';
import {
  applyAssignManager,
  applyDismissManager,
  applyHireManager,
  applyRecallManager,
  applySetManagerLock,
  applySetManagersAuto,
  processManagerTransferArrivals,
} from '../engine/managers';
import {
  appendNationLedger,
  applyWithdrawNationToCommander,
  resolveInboxItem as resolveNationInboxItem,
} from '../engine/nationInbox';
import {
  applySetPolicySlot,
  applySetPolicySlotAuto,
} from '../engine/nationPolicies';
import {
  clearAllWorldOps,
  launchWorldOpForFaction,
  resolveCounterAttackMissionWin,
  runCounterAttackAutoNow,
  runCounterSabotageAutoNow,
  sanitizeStorytellerConfig,
  triggerCounterAttackReaction,
  type LaunchWorldOpResult,
} from '../engine/worldOps';
import {
  resolveConvoyAmbushResult,
  runConvoyAmbushAutoNow,
  runConvoyInterceptAutoNow,
  sanitizeSupplyConvoysConfig,
} from '../engine/supplyConvoys';
import {
  applyFleetEventBattleOutcome,
  computeAllInAttackPlan,
  launchMothershipForFaction,
  resolveMothershipTurnSkills,
  sanitizeFleetEventsConfig,
  shouldMothershipRetreatNow,
} from '../engine/fleetEvents';
import {
  buyGear,
  resolveGearShipmentAmbushResult,
  runGearShipmentAmbushAutoNow,
  sanitizeGearMarketConfig,
  setBaseGearMarketAuto,
  setBaseGearPriceOverride,
  setNationGearPriceOverride,
  type BuyGearOptions,
  type BuyGearResult,
} from '../engine/gearMarket';
import {
  payToEndFinancialScandal,
  startNationEvent,
  type StartNationEventResult,
} from '../engine/event3';
import {
  applyShoppingMonthDiscount,
  depositToBaseEventFund,
  getShoppingMonthDiscountPct,
  resolveBaseEventCard,
  startPaidBaseEvent,
  transferBaseFundToEventFund,
  type BaseEventCardChoiceId,
  type StartPaidBaseEventResult,
} from '../engine/baseEvents';
import { applyPostBattleGarrisonConsequences } from '../engine/chiVien';
import {
  FORCE_COMMIT_GROUPS,
  releaseBaseGear,
  reserveBaseGear,
  sanitizeBaseForceCommit,
  sanitizeForceCommitConfig,
} from '../engine/forceCommit';
import { buildEnrageActivationLogs } from '../engine/enrage';
import {
  equipItemOnGear,
  generateItemInstance,
  getItemEquippedByGear,
  getSellPrice,
  resolveEnchantAttempt,
  rollBattleItemDrops,
  unequipInstanceFromAnyGear,
  unequipSlotOnGear,
} from '../engine/equipment';
import {
  autoPlaceFormation,
  createDefaultSquadFormation,
  enforceFormationCapacities,
  migrateLegacySquadFormation,
  moveUnitToRow,
  sanitizeFormationConfig,
} from '../engine/formation';
import {
  type BattleOptionReasonKey,
  getBattleOptions,
  getSectorFaction,
  isVisible,
  mergeVisibleUnlockedSectors,
  neighbours,
  pickDefaultBattle,
  validateBattleLaunch,
  visibleNodeIds,
} from '../engine/frontline';
import {
  getDefaultInventoryFilterState,
  RARITY_RANK,
} from '../engine/inventory';
import {
  acceptBaseBonusMission,
  advanceCampaignMonth,
  applyBaseEngineerBoost,
  applyBattleBaseConsequences,
  type BaseActionResult,
  getBaseState,
  hirePilotForNextBattle,
  type MonthAdvanceSummary,
  type RaidStrikeResult,
  startBaseRepair,
} from '../engine/mapWorld';
import {
  applyBaseRepair,
  type BaseRepairFailureReason,
  resetAllBaseSiegePools,
  sanitizeBaseSiegeConfig,
  summarizeAssaultForceFromUnits,
} from '../engine/baseSiege';
import {
  applyBannerDefaultsV1Migration,
  applyDefaultAutoSuppliesOnToPilot,
  applyDefaultSkillMaxV30,
  applyDefaultSwitchesOn,
  applyEnemyLevelRangesV2Migration,
  applyEventsMonthV1Migration,
  applyGalacticFederationEventV1Migration,
  applyIntelBagMigration,
  applyIntelDefaultsV2Migration,
  applyMerchantEventsV1Migration,
  applySupplyPassiveV2Migration,
  applyThreatReinforceOffMigration,
  applyVoiceV2Migration,
  applyWpWeekMonthsV1Migration,
  createDefaultAdminConfig,
  createFreshCampaignState,
  CURRENT_SAVE_VERSION,
  getBoxCapacity,
  migrateSaveData,
  sanitizeAdminUiConfig,
  sanitizeBannerDefaultsV1,
  sanitizeBattleStatusStripConfig,
  sanitizeCardFramesPerRowDesktop,
  sanitizeCardFramesPerRowPhone,
  sanitizeEventsMonthV1,
  sanitizeFrameFxConfig,
  sanitizeGalacticFederationEventV1,
  sanitizeLogExpandedRecentRounds,
  sanitizeMerchantEventsV1,
  sanitizeNoticeDurationSec,
  sanitizeSkillMaxV30,
  sanitizeSwitchesOnV1,
  sanitizeThreatConfig,
  sanitizeWorldClock,
  sanitizeWorldTimeConfig,
  sanitizeWpWeekMonthsV1,
  type PersistedCampaignState,
} from '../engine/migration';
import {
  initEnemyFactionState,
  syncEnemyManagers,
} from '../engine/enemyFaction';
import {
  advanceIntelMerchantToDay,
  applyBuyIntelItem,
  applySummonIntelMerchant,
} from '../engine/intelMerchant';
import {
  moveAllUnusedToWarehouse as moveAllUnusedToWarehouseEngine,
  moveToBox as moveToBoxEngine,
  moveToWarehouse as moveToWarehouseEngine,
  type WarehouseTransferResult,
} from '../engine/warehouse';
import {
  clearPirateIncidentById,
  ensureIdle,
  isPirateIncidentId,
  registerPirateBattleSourceProvider,
  rollIncident,
  sanitizePirateIncidents,
  sanitizePiratesConfig,
  spawnOnMonth,
} from '../engine/pirates';
import { sanitizeEnemyLevelConfig } from '../engine/enemyLevel';
import { sanitizeModuleDropConfig } from '../engine/moduleDrop';
import { applyExpCardBatchToGear } from '../engine/cardTiers';
import { sanitizeMysteryBoxesConfig } from '../data/mysteryBoxes';
import {
  applyMysteryBoxRoll,
  canOpenMysteryBoxRow,
  grantMysteryBox,
  rollMysteryBox,
  type MysteryBoxRollItemKind,
} from '../engine/mysteryBoxes';
import {
  getMedalWpValue,
  grantMedalsToMap,
  parseMedalId,
  sanitizePilotMedals,
} from '../engine/medals';
import {
  addSupplyToConsumables,
  applyBattleSupplyUse,
  buildSupplyUseFeedback,
  getSupplyStackCap,
  getSupplyStockCount,
  sanitizeSupplyEconomyConfig,
  sanitizeSupplyLoadout,
  sanitizeSupplyLoadoutSlots,
  sanitizeSupplyScanCount,
  sanitizeSupplyStackConfig,
  sanitizeSupplyUsesPerTurn,
  setSupplyLoadout as setSupplyLoadoutEngine,
  tickBattleSupplyForUnit,
  type SupplyLoadoutReject,
} from '../engine/supplies';
import {
  drainSectorSupply,
  runNpcSupplyStep,
  sanitizeNpcSupplyConfig,
} from '../engine/npcSupply';
import {
  pickAutoSupplies,
  sanitizeAutoSuppliesConfig,
} from '../engine/supplyAi';
import {
  applyActionVoiceHooks,
  emitOutcomeVoice,
  emitVoice,
  sanitizeVoiceConfig,
} from '../engine/voice';
import {
  addSupplyCrateToConsumables,
  addSupplyWithOverflow,
  applySupplyRewardGrant,
  getPilotMaxGearLevel,
  rollSupplyCrateContents,
  rollSupplyReward,
  sanitizeSupplyRewardsConfig,
} from '../engine/supplyRewards';
import {
  computeSupplyPrice,
  sanitizePriceOverrides,
} from '../engine/itemPrice';
import {
  getChestKindFromConsumable,
  getSkillCardChestCandidates,
  getSkillCardChestOwnedCount,
  getSkillCardChestPriceWp,
  grantSkillCardChest,
  resolveCardShopConfig,
  rollCardChestStock,
  rollCardShopStock,
  rollCardShopStocks,
  rollSkillCardFromChest,
  sanitizeCardChestStock,
  sanitizeCardShopConfig,
  sanitizeCardShopStock,
} from '../engine/cardShop';
import {
  clearModule as clearModuleEngine,
  setModule as setModuleEngine,
} from '../engine/extenders';
import {
  isValidSavePayloadShape,
  SAVE_IMPORT_BACKUP_STORAGE_KEY,
  validateImportSaveVersion,
} from '../engine/saveExport';
import { DEFAULT_QUICK_SELL_CONFIG } from '../engine/quickSell';
import {
  buildShopOptionsFromState,
  generateCategorizedShopStock,
  generateSupplyShopStock,
  generateSupplyShopStockWp,
  generateWpMarketOffers,
  rollBlackMarketMedalOffer,
  rollCrateShopStockCredit,
  rollCrateShopStockWp,
  rollVoucherShopStockWp,
  getCrateCreditPrice,
  getMaxGearLevel,
  getSupplyWpPrice,
  getWpShopRefreshInfo,
  hasOperationalShipyard,
  sanitizeBlackMarketMedalOffer,
  sanitizeCrateShopConfig,
  sanitizeCrateShopStock,
  sanitizeSupplyShopConfig,
  sanitizeSupplyShopExtraConfig,
  sanitizeSupplyShopMaxRefreshes,
  sanitizeSupplyShopRefresh,
  sanitizeSupplyShopRefreshBaseCost,
  sanitizeSupplyShopStock,
  sanitizeSupplyShopStockWp,
  sanitizeWpShopRefreshConfig,
} from '../engine/shop';
import {
  buyOpeningCard,
  equipPassiveToGear,
  equipSkillToGearBar,
  getSkillsForClass,
  learnOrUpgradeSkillOnGear,
  unequipPassiveFromGear,
  unequipSkillFromGearBar,
} from '../engine/skills';
import { sanitizeStatusDisplayDefaults } from '../utils/statusDisplayPrefs';
import {
  ALLOWED_BATTLE_SPEEDS,
  clampDefeatStreakLimit,
  DEFAULT_DEFEAT_STREAK_LIMIT,
  isValidBattleSpeed,
  LOOP_PREFS_STORAGE_KEY,
  migrateLegacyLoopPrefs,
  readDeviceBattleSpeed,
  readDeviceLoopPrefs,
  writeDeviceBattleSpeed,
  writeDeviceLoopPrefs,
} from '../utils/battleDisplay';
import {
  fillEmptyStarterSlotsForPilot,
  grantStarterSetToGear,
} from '../engine/starter';
import {
  addOwnedCard,
  getCardDef,
  grantStarterEventPack,
  sanitizeOwnedCards,
  sanitizeStarterEventConfig,
  sanitizeStarterEventGranted,
} from '../engine/starterEvent';
import {
  getValueCardPrice,
  resolveValueCardInfoById,
  rollValueCardStock,
  sanitizeValueCardShopConfig,
  sanitizeValueCardStock,
} from '../engine/valueCardShop';
import {
  computeStarterSupportExp,
  getStarterSupportMaxLevel,
  isStarterSupportActive,
  sanitizeStarterSupportConfig,
} from '../engine/starterSupport';
import {
  getEffectiveStarterSupportWorldLevel,
  maybeEmitWorldLevelNews,
  sanitizeWorldLevelConfig,
  updateWorldLevelPeaks,
} from '../engine/worldLevel';
import {
  ROOKIE_BOOST_BANNER_MSG,
  applyRookieBoostCard,
  applyRookieBoostUnlockGift,
  buyPremiumRookieCardFromPilot,
  grantRookieBoostCardsToPilot,
  sanitizeRookieBoostConfig,
  stepPremiumStockOnWpRefresh,
  stepRookieBoostOnWorldDayTick,
  type BuyPremiumRookieCardReason,
  type RookieBoostPreviewResult,
} from '../engine/rookieBoost';
import { aggregateBattleStats } from '../engine/battleStats';
import {
  allocateGearStats,
  applyExpToGear,
  estimateBattlesToNextLevel,
  getTotalAvailablePointsForLevel,
  resetGearStatAllocations,
} from '../engine/stats';
import {
  getDerivedSecondsPerDay,
  resetWorldClock,
  settleWorldClock,
  tickWorld,
  type WorldTickResult,
} from '../engine/worldClock';
import {
  chooseAction,
  createBlankTacticsRule,
  createDefaultSimpleTactics,
  createPresetTactics,
  createSimplePresetConfig,
  evaluateAutoSafety,
  generateTacticsFromSimple,
  sanitizeGearTactics,
  shouldStopAutoRepeat,
} from '../engine/tactics';
import type {
  ActionType,
  AdminConfig,
  AutoEquipPlan,
  AutoEquipUndoSnapshot,
  AutoRepeatDefeatRule,
  AutoRepeatLimit,
  AutoRepeatRunToast,
  AutoRepeatSession,
  AutoSafetyConfig,
  AutoStopReason,
  BaseFaction,
  BaseLifeState,
  BaseRuntimeState,
  BaseTab,
  BattleEvent,
  BlackMarketMedalOffer,
  BattleKind,
  BattleRoundSnapshot,
  BattleSpeed,
  BattleState,
  ManagerActionPayer,
  ManagerActionResult,
  NationInboxActionResult,
  NationInboxChoice,
  NationWithdrawResult,
  PolicyActionResult,
  PolicyGroup,
  WpExchangeResult,
  BattleSummary,
  BattleViewMode,
  CardShopChestKind,
  CombatFxEvent,
  CombatFxTone,
  CombatLogEntry,
  CombatRow,
  ExtenderEquipFailureReason,
  CombatUnit,
  ConsumableItem,
  CrateShopListing,
  EnchantAttemptResult,
  EquipmentSlot,
  EquipValidationResult,
  FloatingPopup,
  ForceCommitManagerAutoConfig,
  ForceCommitRow,
  ForceCommitRowId,
  GearTacticsProfile,
  InventoryFilterState,
  ItemInstance,
  ItemRarity,
  Language,
  CommanderLoanPurpose,
  LaunchBattleOptions,
  MapPackDefinition,
  MechClassId,
  NationLedgerEntry,
  PaperDollSlot,
  PilotAccount,
  QuickSellFilterConfig,
  QuickSellUndoState,
  ScreenState,
  ShopItemListing,
  SimpleTacticsConfig,
  SimpleTacticsPresetId,
  SkillValidationResult,
  StatBlock,
  SupplyShopListing,
  SupplyShopRefreshState,
  SupplyShopWpListing,
  SystemToastBanner,
  BuyIntelItemResult,
  IntelMerchantPayer,
  SummonIntelMerchantResult,
  TacticsPresetId,
  TacticsRule,
  ValueCardShopListing,
  VoucherShopListing,
  WorldOpFaction,
  WorldOpKind,
  SabotageSubKind,
  WpMarketOffer,
  FleetBattleType,
  FleetSelfFightConfig,
  RaidId,
  RaidModeId,
  BattleRaidState,
  BattleRaidSummary,
} from '../types/game';
import { sanitizeRaidsConfig } from '../data/raids';
import {
  abandonRaidRun,
  buildRaidStageBattleState,
  getPilotRaidProgress,
  getRaidNpcGearRange,
  makeRaidSimLossKey,
  onStageLoss,
  onStageWin,
  spawnRaidStage2Wave2,
  startRaidRun,
  type StartRaidRunResult,
} from '../engine/raid';
import {
  applyRaidPostActionChecks,
  onRaidRoundStart,
  resolveKemeteRaidTurn,
  resolveSentinelRaidTurn,
} from '../engine/raidKemete';
import {
  computeStageIfPointsPayout,
  getRaidRewardPreview,
  getRaidWorldMonthIndex,
  rollRaidStage3Drops,
} from '../engine/raidReward';
import {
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
  sanitizeRadarPopupBigMaxUnits,
  sanitizeRadarPopupLargeScalePct,
  sanitizeRadarPopupSmallScalePct,
  sanitizeRadarPopupStartScalePct,
} from '../utils/radarPopup';
import { soundFx } from '../utils/sound';

export const ENABLE_ADMIN_CP: boolean =
  import.meta.env.VITE_ENABLE_ADMIN_CP !== 'false';

export const ADMIN_UNLOCK_STORAGE_KEY = 'dream_ace_admin_enabled';

function readPersistedAdminUnlock(): boolean {
  if (isPublicBuild()) return false;
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(ADMIN_UNLOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writePersistedAdminUnlock(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (enabled) {
      window.localStorage.setItem(ADMIN_UNLOCK_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(ADMIN_UNLOCK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

let inMemoryImportBackupJson: string | null = null;

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readImportBackupRaw(): string | null {
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      return storage.getItem(SAVE_IMPORT_BACKUP_STORAGE_KEY);
    } catch {
      return inMemoryImportBackupJson;
    }
  }
  return inMemoryImportBackupJson;
}

function writeImportBackupRaw(raw: string): void {
  inMemoryImportBackupJson = raw;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.setItem(SAVE_IMPORT_BACKUP_STORAGE_KEY, raw);
    } catch {
      // Fall back to in-memory backup if storage quota/availability fails
    }
  }
}

function clearImportBackupRaw(): void {
  inMemoryImportBackupJson = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(SAVE_IMPORT_BACKUP_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }
}

function hasPersistedImportBackup(): boolean {
  const raw = readImportBackupRaw();
  return typeof raw === 'string' && raw.length > 0;
}

export type SaveSnapshotPayload = PersistedCampaignState & {
  autoRepeatStopOnDefeat: boolean;
};

function buildSaveSnapshotFromState(state: GameStoreState): SaveSnapshotPayload {
  return {
    pilot: state.pilot,
    shopStock: state.shopStock,
    supplyShopStock: state.supplyShopStock,
    supplyShopStockWp: state.supplyShopStockWp,
    voucherShopStockWp: state.voucherShopStockWp,
    valueCardStockCredit: state.valueCardStockCredit,
    valueCardStockWp: state.valueCardStockWp,
    cardShopStockWp: state.cardShopStockWp,
    cardChestStockWp: state.cardChestStockWp,
    crateShopStockWp: state.crateShopStockWp,
    crateShopStockCredit: state.crateShopStockCredit,
    blackMarketOffer: state.blackMarketOffer,
    supplyShopRefresh: state.supplyShopRefresh,
    wpMarketOffers: state.wpMarketOffers,
    battlesUntilRestock: state.battlesUntilRestock,
    inventoryFilterState: state.inventoryFilterState,
    quickSellConfig: state.quickSellConfig,
    selectedSectorId: state.selectedSectorId,
    hasSaveData: state.hasSaveData,
    muted: state.muted,
    battleSpeed: state.battleSpeed,
    skipAnimations: state.skipAnimations,
    battleViewMode: state.battleViewMode,
    language: state.language,
    autoRepeatStopOnDefeat: state.autoRepeatStopOnDefeat,
    adminConfig: state.adminConfig,
  };
}

export type ShopSubTab = 'buy' | 'sell' | 'warpoints' | 'supply';

interface GameStoreState {
  // Persisted state (v7 per-Gear + full Skill System + Random Shop + Inventory Filters + Admin CP)
  pilot: PilotAccount;
  shopStock: ShopItemListing[];
  supplyShopStock: SupplyShopListing[];
  supplyShopStockWp: SupplyShopWpListing[];
  voucherShopStockWp: VoucherShopListing[];
  valueCardStockCredit?: ValueCardShopListing[];
  valueCardStockWp?: ValueCardShopListing[];
  cardShopStockWp: string[];
  cardChestStockWp: CardShopChestKind[];
  crateShopStockWp: CrateShopListing[];
  crateShopStockCredit: CrateShopListing[];
  blackMarketOffer: BlackMarketMedalOffer | null;
  supplyShopRefresh: SupplyShopRefreshState;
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

  // Session UI / Battle state (transient)
  screen: ScreenState;
  activeTab: BaseTab;
  hubLastTab: Partial<Record<HubId, BaseTab>>;
  shopSubTab: ShopSubTab;
  battle: BattleState | null;
  adminUnlocked: boolean;
  adminPanelOpen: boolean;
  libraryWideView: boolean;
  openBaseScreenId: string | null;
  autoBattleEnabled: boolean;
  tacticsModalOpen: boolean;
  autoRepeatLimit: AutoRepeatLimit;
  autoRepeatDefeatRule: AutoRepeatDefeatRule;
  autoRepeatDefeatStreakLimit: number;
  autoRepeatStopOnDefeat: boolean;
  autoRepeatSession: AutoRepeatSession | null;
  autoRepeatToast: AutoRepeatRunToast | null;
  battleLaunchToast: {
    id: string;
    reasonKey: BattleOptionReasonKey;
    sectorId: string;
  } | null;
  quickSellUndo: QuickSellUndoState | null;
  autoEquipUndo: AutoEquipUndoSnapshot | null;
  hasImportBackup: boolean;
  lastRaidNotice: RaidStrikeResult[] | null;
  pendingMonthTicks: number;
  pendingDays: number;
  lastMonthTicks: {
    lastSummary: MonthAdvanceSummary | null;
    count: number;
  } | null;
  worldCatchUp: WorldCatchUpProgress | null;
  mapFocusRequest: { sectorId: string; nonce: number } | null;
  mapLaunchRequest: { nonce: number } | null;
  libraryTarget: { group: RosterGroup | 'pilot'; id: string; nonce: number } | null;
  commandTabRequest: { tab: string; fleetId?: string; nonce: number } | null;
  pendingTaskForceDraft: {
    mission?: 'border' | 'trade' | null;
    targetSectorId?: string;
    assignedBases?: string[];
    assignedRoutes?: Array<{ a: string; b: string }>;
    members?: Array<{ fleetId: string; gear: number; whenBusy?: 'after' | 'now' }>;
    leaderId?: string | null;
    days?: number | null;
    name?: string;
    role?: 'reserve' | 'patrol' | 'defend' | 'assault' | 'pirate';
    replaceTaskForceId?: string;
    sourceInboxItemId?: string;
    nonce: number;
  } | null;
  systemToastQueue: SystemToastBanner[];
  consumeSystemToasts: () => void;

  // Language
  setLanguage: (lang: Language) => void;

  // Navigation & Campaign creation
  setScreen: (screen: ScreenState) => void;
  setActiveTab: (tab: BaseTab) => void;
  openHub: (hubId: HubId) => void;
  requestMapLaunch: () => void;
  clearMapLaunchRequest: () => void;
  setLibraryWideView: (wide: boolean) => void;
  openLibraryEntry: (group: RosterGroup | 'pilot', id: string) => void;
  clearLibraryTarget: () => void;
  openCommandSubTab: (tab: string, fleetId?: string) => void;
  clearCommandTabRequest: () => void;
  openTaskForceDispatch: (draft: {
    mission?: 'border' | 'trade' | null;
    targetSectorId?: string;
    assignedBases?: string[];
    assignedRoutes?: Array<{ a: string; b: string }>;
    members?: Array<{ fleetId: string; gear: number; whenBusy?: 'after' | 'now' }>;
    leaderId?: string | null;
    days?: number | null;
    name?: string;
    role?: 'reserve' | 'patrol' | 'defend' | 'assault' | 'pirate';
    replaceTaskForceId?: string;
    sourceInboxItemId?: string;
  }) => void;
  clearPendingTaskForceDraft: () => void;
  openBaseScreen: (sectorId: string | null) => void;
  setShopSubTab: (subTab: ShopSubTab) => void;
  openWarPointShop: () => void;
  startCampaign: (pilotName?: string, starterClassId?: MechClassId) => void;
  continueCampaign: () => void;
  enterCampaignWithLoading: (
    action: 'continue' | 'new',
    opts?: {
      pilotName?: string;
      starterClassId?: MechClassId;
      nowMs?: number;
      yieldFrame?: () => Promise<void>;
      waitMs?: (ms: number) => Promise<void>;
      minHoldBeforeExitMs?: number;
      exitDurationMs?: number;
    }
  ) => Promise<void>;
  resetCampaign: () => void;

  // Pilot & Garage (per-Gear) actions
  setPilotName: (name: string) => void;
  selectActiveGear: (classId: MechClassId) => void;
  buyGear: (classId: MechClassId) => { ok: boolean; cost: number };
  commitStatAllocations: (pending: StatBlock) => void;
  resetStatAllocations: () => void;
  selectSector: (sectorId: string) => void;
  requestMapFocus: (sectorId: string) => void;
  clearMapFocusRequest: () => void;
  repairBase: (sectorId: string) => BaseActionResult;
  repairBaseHp: (sectorId: string) => {
    ok: boolean;
    reason?: BaseRepairFailureReason;
    cost?: number;
    healed?: number;
  };
  repairBaseShield: (sectorId: string) => {
    ok: boolean;
    reason?: BaseRepairFailureReason;
    cost?: number;
    healed?: number;
  };
  advanceMonth: () => MonthAdvanceSummary;
  tickWorldClock: (
    nowMs?: number,
    opts?: { maxMonthsBudget?: number }
  ) => WorldTickResult;
  runWorldCatchUp: (opts?: {
    nowMs?: number;
    mode?: 'full' | 'banner';
    yieldFrame?: () => Promise<void>;
    shouldAbort?: () => boolean;
    maxStepDays?: number;
    manageOverlay?: boolean;
  }) => Promise<WorldCatchUpRunResult>;
  cancelWorldCatchUp: () => void;
  setWorldMonthSeconds: (monthSeconds: number, nowMs?: number) => void;
  setWorldPaused: (paused: boolean, nowMs?: number) => void;
  clearLastMonthTicks: () => void;
  clearRaidNotice: () => void;
  hireWingmanAtBase: (sectorId: string, classId?: MechClassId) => BaseActionResult;
  acceptMissionAtBase: (sectorId: string) => BaseActionResult;
  useEngineerAtBase: (sectorId: string) => BaseActionResult;
  recruitGarrison: (
    sectorId: string,
    payer: BaseEconomyPayer
  ) => Omit<BaseEconomyActionResult, 'pilot'>;
  hireSupport: (
    sectorId: string,
    payer: BaseEconomyPayer
  ) => Omit<BaseEconomyActionResult, 'pilot'>;
  hireNationalGear: (
    amount: number
  ) => Omit<HireNationalGearResult, 'pilot'>;
  buyBaseSupply: (
    sectorId: string,
    payer: BaseEconomyPayer,
    amount10s: number
  ) => Omit<BaseEconomyActionResult, 'pilot'>;
  setBaseAutoRefill: (sectorId: string, autoRefill: boolean) => void;
  setBaseManagerAuto: (
    sectorId: string,
    partial: Partial<ForceCommitManagerAutoConfig> | null
  ) => void;
  setBaseFillOrder: (
    sectorId: string,
    order: ForceCommitRowId[] | null
  ) => void;
  setBaseFillPct: (
    sectorId: string,
    rowId: ForceCommitRowId,
    pct: number
  ) => void;
  setBaseForceCommitRows: (
    sectorId: string,
    rows: Partial<Record<ForceCommitRowId, ForceCommitRow>> | null
  ) => void;
  setBaseCivilForceCommitRow: (sectorId: string, row: ForceCommitRow) => void;
  postCivilOpening: (
    sectorId: string,
    needCount: number,
    wageMonth: number
  ) => { ok: boolean; reason?: string };
  raiseCivilOpeningWage: (
    openingId: string,
    newWageMonth: number
  ) => { ok: boolean };
  cancelCivilOpening: (openingId: string) => { ok: boolean };
  moveCivilForce: (
    fromSectorId: string,
    toSectorId: string,
    count: number
  ) => { ok: boolean };
  setBaseCivilWage: (
    sectorId: string,
    wageMode: 'auto' | 'manual',
    manualWage?: number
  ) => void;
  setBaseCivilAutoRecruit: (sectorId: string, autoRecruit: boolean) => void;
  transferCommanderToNation: (
    amount: number
  ) => Omit<BaseEconomyActionResult, 'pilot'>;
  adminGrantFactionFunds: (
    faction: 'vss' | 'allied' | 'enemy',
    cr: number,
    wp: number
  ) => { ok: boolean; reason?: 'invalid_amount' | 'no_enemy_state' };
  startBuild: (
    sectorId: string,
    buildingId: string,
    payer?: BaseEconomyPayer,
    opts?: { useCommanderWp?: boolean }
  ) => Omit<BaseBuildActionResult, 'pilot'>;
  cancelBuild: (
    sectorId: string,
    buildingId?: string
  ) => Omit<BaseBuildActionResult, 'pilot'>;
  setBaseAutoBuild: (sectorId: string, on: boolean) => void;
  setBasePolicy: (
    sectorId: string,
    policy: BaseGovManualPolicyId | null
  ) => void;
  pinBaseBuild: (sectorId: string, buildingId: string | null) => void;
  doScoutMission: (
    sectorId: string,
    missionId: string
  ) => Omit<ScoutMissionResult, 'pilot'>;
  hireManager: (id: string, payer: ManagerActionPayer) => ManagerActionResult;
  assignManager: (id: string, sectorId: string) => ManagerActionResult;
  recallManager: (id: string) => ManagerActionResult;
  dismissManager: (id: string) => ManagerActionResult;
  setManagerLock: (id: string, on: boolean) => ManagerActionResult;
  setManagersAuto: (on: boolean) => ManagerActionResult;
  resolveInboxItem: (
    id: string,
    choice: NationInboxChoice,
    payer?: ManagerActionPayer,
    editedAmount?: number
  ) => NationInboxActionResult;
  /** Approves all open reinforcement letters, at most `limit` GEAR in total (null = all). */
  approveReinforceRequests: (
    limit: number | null
  ) => Omit<ApproveReinforceRequestsResult, 'pilot'>;
  setCmdrNationSharePct: (pct: number) => void;
  withdrawNationToCommander: (amount: number) => NationWithdrawResult;
  exchangeNationWp: (wp: number) => WpExchangeResult;
  buyIntelItem: (itemId: string, payer: IntelMerchantPayer) => BuyIntelItemResult;
  summonIntelMerchant: () => SummonIntelMerchantResult;
  transferNationToBase: (
    sectorId: string,
    cr: number,
    wp: number
  ) => TransferNationToBaseResult;
  takeoverRepair: (sectorId: string) => TakeoverRepairResult;
  setPolicySlot: (
    slot: number,
    id: string | null,
    group?: PolicyGroup
  ) => PolicyActionResult;
  setPolicySlotAuto: (
    slot: number,
    group?: PolicyGroup
  ) => PolicyActionResult;
  launchWorldOp: (
    kind: WorldOpKind | string,
    targetId?: string | null
  ) => LaunchWorldOpResult;
  runCounterSabotageAuto: (
    opId: string
  ) => { ok: boolean; won: boolean };
  runCounterAttackAuto: (
    opId: string
  ) => { ok: boolean; won: boolean };
  runConvoyAmbushAuto: (
    convoyId: string
  ) => { ok: boolean; won: boolean };
  runConvoyInterceptAuto: (
    convoyId: string,
    baseId: string,
    missionId: string
  ) => { ok: boolean; won: boolean; creditLoot: number };
  buyGearOrder: (
    buyer: 'base' | 'chi_huy' | 'nation',
    fromSectorId: string,
    toSectorId: string,
    level: number,
    count: number,
    opts?: BuyGearOptions
  ) => BuyGearResult;
  setNationGearPrice: (overridePct: number | null) => void;
  setBaseGearPrice: (sectorId: string, overridePct: number | null) => void;
  setBaseGearMarketAutoFlag: (sectorId: string, enabled: boolean) => void;
  runGearShipmentAmbushAuto: (
    shipmentId: string
  ) => { ok: boolean; won: boolean };
  allInGearShipmentRescue: (
    shipmentId: string,
    fromSectorId: string
  ) => { ok: boolean; reason?: string };
  startNationEventAction: (
    rowId: string,
    scaleId?: string
  ) => StartNationEventResult;
  payEndFinancialScandalAction: () => { ok: boolean; costCr: number };
  startPaidBaseEventAction: (
    sectorId: string,
    rowId: string,
    scaleId?: string,
    extendFleetIds?: string[]
  ) => StartPaidBaseEventResult;
  depositBaseEventFundAction: (
    sectorId: string,
    amountCr: number
  ) => { ok: boolean; reason?: string };
  transferBaseFundToEventFundAction: (
    sectorId: string,
    amountCr: number
  ) => { ok: boolean; reason?: string };
  resolveBaseEventCardAction: (
    sectorId: string,
    rowId: string,
    choiceId: BaseEventCardChoiceId,
    buildingId?: string
  ) => { ok: boolean; costCr: number };
  allInAttack: (
    eventId: string,
    fromSectorId: string
  ) => {
    ok: boolean;
    reason?: string;
    allySize?: number;
    enemySize?: number;
  };
  launchAlliedMothership: (opts?: {
    hostSectorId?: string;
    skipYearCheck?: boolean;
  }) => {
    ok: boolean;
    reason?: string;
    eventId?: string;
  };
  adminSpawnWorldOp: (
    faction: WorldOpFaction,
    kind: WorldOpKind | string,
    targetId?: string | null,
    subKind?: SabotageSubKind
  ) => LaunchWorldOpResult;
  adminClearWorldOps: () => void;

  // 3-Row Squad Formation actions
  moveSquadUnitRow: (
    unitId: string,
    targetRow: CombatRow,
    swapWithUnitId?: string
  ) => {
    ok: boolean;
    reason?: 'not_found' | 'same_row' | 'row_full';
    currentCount: number;
    capacity: number;
    swappedWithUnitId?: string;
  };
  autoArrangeSquadFormation: () => void;

  // Gear Skill System actions (engine-enforced class locks & per-Gear bars)
  learnOrUpgradeSkill: (
    skillId: string
  ) => { validation: SkillValidationResult; newLevel: number };
  equipSkillToBar: (skillId: string) => SkillValidationResult;
  unequipSkillFromBar: (skillId: string) => void;
  equipPassiveSkill: (skillId: string) => SkillValidationResult;
  unequipPassiveSkill: (skillId: string) => void;
  buyOpeningCardAction: (cardId: string) => {
    ok: boolean;
    reason: 'ok' | 'invalid_card' | 'already_owned' | 'insufficient_wp';
    cost: number;
  };

  // Auto Battle & Per-Gear Tactics actions
  setAutoBattleEnabled: (enabled: boolean) => void;
  toggleAutoBattle: () => void;
  setTacticsModalOpen: (open: boolean) => void;
  setActiveGearTactics: (tactics: GearTacticsProfile) => void;
  applySimpleTactics: (patch: Partial<SimpleTacticsConfig>) => void;
  applySimpleTacticsPreset: (presetId: SimpleTacticsPresetId) => void;
  resetTacticsToSimple: () => void;
  loadTacticsPreset: (presetId: TacticsPresetId) => void;
  addTacticsRule: () => void;
  updateTacticsRule: (ruleId: string, patch: Partial<TacticsRule>) => void;
  deleteTacticsRule: (ruleId: string) => void;
  reorderTacticsRules: (fromIndex: number, toIndex: number) => void;
  updateTacticsSafety: (patch: Partial<AutoSafetyConfig>) => void;
  setAutoRepeatLimit: (limit: AutoRepeatLimit) => void;
  setAutoRepeatDefeatRule: (rule: AutoRepeatDefeatRule) => void;
  setAutoRepeatDefeatStreakLimit: (limit: number) => void;
  setAutoRepeatStopOnDefeat: (stopOnDefeat: boolean) => void;
  startAutoRepeat: (
    limit?: AutoRepeatLimit,
    sectorId?: string,
    opts?: LaunchBattleOptions
  ) => void;
  stopAutoRepeat: (reason?: AutoStopReason) => void;
  clearAutoRepeatSummary: () => void;
  clearAutoRepeatToast: () => void;
  clearBattleLaunchToast: () => void;

  // Equipment, Inventory, Quick Sell, Shop, WP Market & Consumables actions
  setInventoryFilterState: (patch: Partial<InventoryFilterState>) => void;
  resetInventoryFilterState: () => void;
  setQuickSellConfig: (patch: Partial<QuickSellFilterConfig>) => void;
  toggleItemLock: (instanceId: string) => void;
  toggleItemFavorite: (instanceId: string) => void;
  markItemSeen: (instanceId: string) => void;
  bulkSetItemLock: (instanceIds: string[], locked: boolean) => void;
  bulkSellItems: (instanceIds: string[]) => {
    soldCount: number;
    creditsEarned: number;
  };
  executeQuickSell: (instanceIds: string[]) => {
    soldCount: number;
    creditsEarned: number;
  };
  moveToWarehouse: (ids: string[]) => WarehouseTransferResult;
  moveToBox: (ids: string[]) => WarehouseTransferResult;
  moveAllUnusedToWarehouse: () => WarehouseTransferResult;
  setSupplyLoadout: (
    gearId: MechClassId,
    ids: string[]
  ) => { ok: boolean; rejected: SupplyLoadoutReject[]; reason?: 'locked' };
  setExtenderModule: (
    gearId: MechClassId,
    index: number,
    instanceId: string | null
  ) => {
    ok: boolean;
    reason?: ExtenderEquipFailureReason | 'locked';
    reasonKey?: string | null;
    conflictSocket?: number;
    reasonParams?: { socket: number };
  };
  undoQuickSell: () => { ok: boolean; restoredCount: number };
  clearQuickSellUndo: () => void;
  previewAutoEquip: (
    mode: 'single' | 'all',
    targetGearId?: MechClassId
  ) => AutoEquipPlan;
  applyAutoEquip: (
    plan: AutoEquipPlan
  ) => { ok: boolean; changedSlotsCount: number };
  undoAutoEquip: () => { ok: boolean; restoredGearsCount: number };
  clearAutoEquipUndo: () => void;
  equipItem: (instanceId: string) => EquipValidationResult;
  unequipSlot: (slot: PaperDollSlot) => void;
  unequipInstanceEverywhere: (instanceId: string) => void;
  buyShopItem: (instanceId: string) => { ok: boolean };
  buySupply: (
    templateId: string,
    qty: number
  ) => { ok: boolean; bought: number; reason?: string };
  buySupplyWp: (
    slotId: string,
    qty: number
  ) => { ok: boolean; bought: number; reason?: string };
  buyVoucher: (
    id: string,
    qty: number
  ) => { ok: boolean; bought: number; reason?: string };
  buyValueCard: (
    cardId: string,
    qty: number,
    currency: 'CR' | 'WP'
  ) => {
    ok: boolean;
    bought: number;
    reason?:
      | 'locked'
      | 'invalid_qty'
      | 'not_in_stock'
      | 'sold_out'
      | 'insufficient_wp'
      | 'insufficient_cr'
      | 'switch_off';
  };
  buyCrateWp: (
    slotId: string,
    qty: number
  ) => {
    ok: boolean;
    bought: number;
    cost: number;
    cappedByStack?: boolean;
    reason?: 'locked' | 'invalid_qty' | 'not_found' | 'sold_out' | 'full' | 'no_funds';
  };
  buySkillChestWp: (chestKind: CardShopChestKind) => {
    ok: boolean;
    cost: number;
    kind?: 'skill_chest_active' | 'skill_chest_passive';
    reason?: 'locked' | 'disabled' | 'not_found' | 'all_owned' | 'full' | 'no_funds';
  };
  buyCrateCredit: (
    slotId: string,
    qty: number
  ) => {
    ok: boolean;
    bought: number;
    cost: number;
    cappedByStack?: boolean;
    reason?: 'locked' | 'invalid_qty' | 'not_found' | 'sold_out' | 'full' | 'no_funds';
  };
  redeemVouchers: (selection: {
    credit?: Record<string, number>;
    exp?: Record<string, number>;
  }) => {
    ok: boolean;
    reason?: 'no_summary' | 'already_redeemed' | 'not_chargeable';
    creditUsed: Record<string, number>;
    expUsed: Record<string, number>;
    creditRefund: number;
    expRefund: number;
  };
  redeemCard: (
    cardId: string,
    qty?: number
  ) => {
    ok: boolean;
    reason?: 'busy' | 'not_found' | 'invalid_qty' | 'max_level';
    kind?: 'credit' | 'exp' | 'wp';
    credit?: number;
    wp?: number;
    exp?: number;
    appliedExp?: number;
    wastedExp?: number;
    cardsUsed?: number;
    gearId?: MechClassId;
    previousLevel?: number;
    newLevel?: number;
    levelsGained?: number;
  };
  redeemMedal: (
    medalId: string,
    qty?: number
  ) => {
    ok: boolean;
    reason?: 'busy' | 'not_found' | 'invalid_qty';
    medalId?: string;
    tier?: number;
    qtyUsed?: number;
    wpGained?: number;
    newWarPoints?: number;
  };
  refreshSupplyShop: () => {
    ok: boolean;
    cost?: number;
    reason?: 'locked' | 'limit' | 'credits';
    battlesLeft?: number;
  };
  refreshShopStock: () => { ok: boolean; cost: number };
  buyBlackMarketOffer: () => {
    ok: boolean;
    reason?: 'not_found' | 'sold_out' | 'insufficient_credits';
    creditCost?: number;
    medalId?: string;
  };
  buyWpMarketOffer: (offerId: string) => {
    ok: boolean;
    reason?: 'not_found' | 'sold_out' | 'insufficient_wp';
  };
  refreshWpMarket: (rng?: () => number) => {
    ok: boolean;
    cost: number;
    reason?: 'exhausted' | 'insufficient_wp';
    used?: number;
    max?: number;
  };
  useRookieBoostCard: (gearId: MechClassId) => RookieBoostPreviewResult;
  buyPremiumRookieCard: () => {
    ok: boolean;
    reason?: BuyPremiumRookieCardReason;
  };
  clearRookieBoostUnlockPrompt: () => void;
  useBuffCard: (
    cardId: string,
    opts?: { confirmReplace?: boolean }
  ) => UseBuffCardResult;
  useConsumable: (consumableId: string) => {
    ok: boolean;
    openedItem?: ItemInstance;
    openedSupplies?: Array<{ templateId: string; qty: number; lost?: number }>;
    openedCardId?: string;
    reason?:
      | 'all_owned'
      | 'busy'
      | 'disabled'
      | 'not_found'
      | 'nano_not_implemented'
      | 'nano_disabled'
      | 'no_base';
    message?: string;
    kind?: ConsumableItem['kind'];
  };
  openMysteryBox: (
    consumableId: string,
    count?: number | 'all',
    targetSectorId?: string | null
  ) => {
    ok: boolean;
    reason?:
      | 'busy'
      | 'disabled'
      | 'not_found'
      | 'nano_not_implemented'
      | 'nano_disabled'
      | 'no_base'
      | 'invalid_count';
    message?: string;
    rowId?: string;
    opened: number;
    jackpotCount: number;
    soldForCredit: number;
    items: Array<{
      itemKind: MysteryBoxRollItemKind;
      itemId: string;
      family: string;
      tier: number;
      qty: number;
      rolledQty: number;
      lostQty: number;
      jackpotHits: number;
      instanceIds?: string[];
      nanoBaseId?: string;
      nanoSold?: number;
      nanoSoldCr?: number;
    }>;
  };
  sellItem: (instanceId: string) => { ok: boolean; creditsEarned: number };
  sellSupply: (
    templateId: string,
    qty: number
  ) => { ok: boolean; sold: number; creditsEarned: number };
  enchantEquippedSlot: (slot: PaperDollSlot) => EnchantAttemptResult | null;

  // Battle actions
  startBattle: (sectorId?: string, opts?: LaunchBattleOptions) => void;
  reloadBattle: (sectorId?: string, opts?: LaunchBattleOptions) => void;
  startAutoRun: (
    missionRef: AutoMissionRef,
    opts?: { cmdrPick?: number }
  ) => StartAutoRunResult;
  /** Auto-dispatch at every allied base in one go. */
  startAutoRunsEverywhere: (
    kinds: readonly AutoDeployKind[]
  ) => Omit<AutoDeployAllResult, 'pilot'>;
  setBaseTax: (
    sectorId: string,
    group: BuildingJobGroup,
    rate: number
  ) => SetBaseTaxResult;
  setBaseTaxAuto: (
    sectorId: string,
    group: BuildingJobGroup
  ) => SetBaseTaxAutoResult;
  setBaseWelfare: (sectorId: string, pct: number) => SetBaseWelfareResult;
  setBaseWelfareAuto: (sectorId: string) => SetBaseWelfareResult;
  exchangeBaseMarket: (
    sectorId: string,
    from: MarketAsset,
    to: MarketAsset,
    amount: number
  ) => MarketExchangeResult;
  setRefugeePolicy: (
    sectorId: string,
    value: 'nhan_dao' | 'can_bang' | 'dong_cua'
  ) => void;
  setRefugeePolicyAuto: (sectorId: string) => void;
  setCampShare: (sectorId: string, pct: number) => void;
  transferSocialToBaseFund: (
    sectorId: string,
    amount: number
  ) => TransferSocialFundResult;
  startSocialFundCampaign: (
    sectorId: string,
    purpose: 'quoc_phong' | 'cuu_tro' | 'xay_dung'
  ) => StartCampaignResult;
  launchCruiseMissile: (
    fromSectorId: string,
    targetSectorId: string
  ) => CruiseLaunchResult;
  createRelocationOrder: (
    from: string,
    to: string,
    fleets?: number,
    days?: number
  ) => CreateRelocationOrderResult;
  cancelRelocationOrder: (id: string) => void;
  setMinistryAuto: (on: boolean) => void;
  requestFleetLoan: (
    originId: string,
    needed: number,
    orderId?: string
  ) => FleetLoanResult;
  recallCmdrLoan: (
    fleetId: string,
    sectorId: string,
    purpose?: CommanderLoanPurpose
  ) => CommanderLoanActionResult;
  setFleetSelfFight: (fleetId: string, value: FleetSelfFightConfig) => void;
  setAutoOrder: (
    sectorId: string,
    kind: 'patrol' | 'pirate',
    on: boolean,
    months: number | null
  ) => void;
  joinAutoRun: (runId: string) => boolean;
  confirmPrestage: () => void;
  setPrestageUseSpareGear: (use: boolean) => void;
  setPrestageCmdrPick: (cmdrPick: number | undefined) => void;
  cancelPrestage: () => void;
  selectTarget: (unitId: string) => void;
  selectAllyTarget: (unitId: string) => void;
  logRadarInvalidTarget: (targetName: string, reasonKey: string) => void;
  performPlayerAction: (action: ActionType, skillId?: string, transferCount?: number) => void;
  useBattleSupply: (templateId: string) => void;
  performAutoPlayerTurn: () => void;
  performAiTurn: () => void;
  retreatBattle: () => void;
  forceWinBattle: () => void;
  clearExpiredPopups: (ids: string[]) => void;
  clearExpiredFx: (ids: string[]) => void;
  clearExplodedUnits: (ids: string[]) => void;
  clearWingmanChat: () => void;
  returnToHangar: () => void;
  skipEvent: (eventId: string) => void;

  // RAID-1-ENGINE: Infinity Mode "LAST HOPE" actions
  startRaid: (
    mk: number,
    mode: RaidModeId,
    raidId?: RaidId
  ) => StartRaidRunResult;
  launchRaidStage: (raidId?: RaidId) => BattleState | null;
  abandonRaid: (raidId?: RaidId) => void;
  adminSetRaidMk: (mk: number, raidId?: RaidId) => void;
  adminSetRaidBar: (barPct: number, raidId?: RaidId) => void;

  // Audio, View & Speed controls
  toggleMute: () => void;
  setBattleSpeed: (speed: BattleSpeed) => void;
  toggleSkipAnimations: () => void;
  setBattleViewMode: (mode: BattleViewMode) => void;

  // Admin CP actions (all routed through store reducers)
  unlockAdminMode: (openPanel?: boolean) => void;
  setAdminPanelOpen: (open: boolean) => void;
  toggleAdminPanel: () => void;
  adminSetGearLevel: (level: number, gearId?: MechClassId) => void;
  adminAddGearExp: (amount: number, gearId?: MechClassId) => void;
  adminSetGearUnspentPoints: (points: number, gearId?: MechClassId) => void;
  adminAddGearUnspentPoints: (delta: number, gearId?: MechClassId) => void;
  adminResetGearAllocation: (gearId?: MechClassId) => void;
  adminSetCredits: (amount: number) => void;
  adminAddCredits: (delta: number) => void;
  adminSetWarPoints: (amount: number) => void;
  adminAddWarPoints: (delta: number) => void;
  adminGenerateItems: (
    slot: EquipmentSlot,
    tier: number,
    rarity: ItemRarity,
    quantity: number,
    options?: { requiredLevel?: number; rollQuality?: number }
  ) => number;
  adminDeleteItems: (
    mode: 'all_unequipped' | 'by_filter',
    filter?: { maxRarity?: ItemRarity | null; maxTier?: number | null }
  ) => number;
  adminFillInventory: (count: number) => number;
  adminRestockShopNow: () => void;
  adminRerollCardShopNow: () => string[];
  adminForceAddShopItem: (options: {
    templateId?: string;
    slot: EquipmentSlot;
    tier: number;
    rarity: ItemRarity;
  }) => void;
  adminUnlockAllSkillsForGear: (gearId?: MechClassId, maxLevel?: boolean) => void;
  adminGrantAllOpeningCards: () => void;
  adminResetBattleCooldowns: () => void;
  adminSkipBattleToRound: (targetRound: number) => void;
  adminSetCampaignMonth: (month: number) => void;
  adminSetBaseFaction: (sectorId: string, faction: BaseFaction) => void;
  adminTriggerEnemyAttack: (sectorId: string) => void;
  adminSpawnPirateIncident: () => boolean;
  adminClearPirateIncidents: () => void;
  adminRemovePirateIncident: (incidentId: string) => void;
  adminRefillAllSectorSupply: () => void;
  adminResetAllBaseSiege: () => void;
  adminUnlockAllGears: () => void;
  adminUnlockAllSectors: () => void;
  adminApplyStarterToEmptySlots: () => number;
  adminGrantStarterEventNow: () => number;
  adminResetStarterEventGranted: () => void;
  adminGiveSupply: (
    target: string,
    qty: number
  ) => {
    ok: boolean;
    kind: 'supply_crate' | 'battle_supply';
    templateId?: string;
    added: number;
    lost: number;
  };
  adminGiveSkillChest: (
    kind: CardShopChestKind,
    qty?: number
  ) => {
    ok: boolean;
    kind: 'skill_chest_active' | 'skill_chest_passive';
    added: number;
    lost: number;
  };
  adminGiveBuffCard: (
    cardId: string,
    qty: number
  ) => { ok: boolean; cardId?: string; qty?: number };
  adminGrantRookieBoostCards: (count: number) => { ok: boolean; added: number };
  adminGrantGuardianReward: (multiplier?: number) => GrantGuardianRewardResult;
  adminGrantBoxItem: (
    itemId: string,
    qty: number
  ) => {
    ok: boolean;
    kind?: 'mystery_box' | 'card_wp';
    itemId?: string;
    added: number;
  };
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  applyMapPack: (
    pack: MapPackDefinition | null
  ) => {
    ok: boolean;
    reason?: 'in_battle' | 'auto_repeat_active' | 'invalid_pack';
    nodes: number;
    lanes: number;
  };
  applyWorldAndResetProgress: (
    pack: MapPackDefinition | null
  ) => {
    ok: boolean;
    reason?: 'in_battle' | 'auto_repeat_active' | 'invalid_pack';
    nodes: number;
    lanes: number;
  };
  adminExportSaveJson: () => string;
  adminImportSaveJson: (rawJson: string) => { ok: boolean; error?: string };

  // Portable Save Export / Import with One-Time Backup Undo (SV1a)
  exportSaveStateSnapshot: () => SaveSnapshotPayload;
  importSaveFromEnvelope: (
    rawState: unknown,
    saveVersion: number
  ) =>
    | { ok: true; migratedVersion: number }
    | {
        ok: false;
        code: 'BATTLE_ACTIVE' | 'VERSION_TOO_NEW' | 'CORRUPT';
        error: string;
      };
  undoSaveImport: () => { ok: boolean; error?: string };

  // CAPITAL-1a: opt-in capital scaling for existing worlds (UI button wired in CAPITAL-1b)
  applyCapitalScaleToCurrentWorld: () => number;
}

function findNextAliveTurnIndex(
  turnOrder: string[],
  units: CombatUnit[],
  startFromIndex: number
): { nextIndex: number; wrappedRound: boolean } {
  const total = turnOrder.length;
  for (let step = 1; step <= total; step++) {
    const idx = (startFromIndex + step) % total;
    const unitId = turnOrder[idx];
    const unit = units.find((u) => u.id === unitId);
    if (unit && unit.alive) {
      const wrappedRound = startFromIndex + step >= total;
      return { nextIndex: idx, wrappedRound };
    }
  }
  return { nextIndex: startFromIndex, wrappedRound: false };
}

function enrichLogEntries(
  entries: CombatLogEntry[],
  actor: CombatUnit,
  autoRuleNumber?: number
): CombatLogEntry[] {
  return entries.map((e, idx) => ({
    ...e,
    actorSide: e.actorSide ?? actor.side,
    actorIsPlayer: e.actorName === actor.name ? actor.isPlayer : e.actorIsPlayer,
    actorIsBoss: e.actorName === actor.name ? Boolean(actor.isBoss) : e.actorIsBoss,
    // Tag the primary action log entry with [AUTO #N] when executed by Auto tactics
    autoRuleNumber:
      autoRuleNumber !== undefined && idx === 0 ? autoRuleNumber : e.autoRuleNumber,
  }));
}

function playCue(
  cue: 'laser' | 'heavy' | 'shield' | 'evade' | 'defend' | 'heal' | 'destroy',
  skipAnim: boolean
): void {
  if (skipAnim) return;
  switch (cue) {
    case 'laser':
      soundFx.playLaser();
      break;
    case 'heavy':
      soundFx.playHeavy();
      break;
    case 'shield':
      soundFx.playShield();
      break;
    case 'evade':
      soundFx.playEvade();
      break;
    case 'defend':
      soundFx.playDefend();
      break;
    case 'heal':
      soundFx.playHeal();
      break;
    case 'destroy':
      soundFx.playDestroy();
      break;
  }
}

function appendRoundSnapshot(
  snapshots: BattleRoundSnapshot[],
  round: number,
  units: CombatUnit[]
): BattleRoundSnapshot[] {
  const snap = createRoundHpSnapshot(round, units);
  const idx = snapshots.findIndex((s) => s.round === round);
  if (idx >= 0) {
    const next = [...snapshots];
    next[idx] = snap;
    return next;
  }
  return [...snapshots, snap];
}

function stampTurnEvents(
  events: BattleEvent[],
  turnNumber: number
): BattleEvent[] {
  return events.map((e) => ({ ...e, turn: turnNumber }));
}

function applyRaidPostActionAndWave2(params: {
  battle: BattleState;
  pilot: PilotAccount;
  prevUnits: CombatUnit[];
  updatedUnits: CombatUnit[];
  adminConfig: AdminConfig;
  skipVisualFx: boolean;
  nextLog: CombatLogEntry[];
  nextPopups: FloatingPopup[];
  nextEvents: BattleEvent[];
  nextTurnCounter: number;
}): {
  units: CombatUnit[];
  raid: BattleRaidState | undefined;
  log: CombatLogEntry[];
  popups: FloatingPopup[];
  events: BattleEvent[];
  turnOrder: string[];
  enemySize: number | undefined;
  selectedTargetId: string | null;
} {
  const {
    battle,
    pilot,
    prevUnits,
    updatedUnits,
    adminConfig,
    skipVisualFx,
    nextTurnCounter,
  } = params;
  if (!battle.raid) {
    return {
      units: updatedUnits,
      raid: undefined,
      log: params.nextLog,
      popups: params.nextPopups,
      events: params.nextEvents,
      turnOrder: battle.turnOrder,
      enemySize: battle.enemySize,
      selectedTargetId: battle.selectedTargetId,
    };
  }

  let log = params.nextLog;
  let popups = params.nextPopups;
  let events = params.nextEvents;

  const post = applyRaidPostActionChecks(
    battle,
    prevUnits,
    updatedUnits,
    adminConfig
  );
  let units = post.units;
  let raid = post.raid;
  let turnOrder = battle.turnOrder;
  let enemySize = battle.enemySize;
  let selectedTargetId = battle.selectedTargetId;

  if (post.logs.length > 0) log = [...log, ...post.logs];
  if (!skipVisualFx && post.popups.length > 0) {
    popups = [...popups, ...post.popups].slice(-18);
  }
  if (post.events.length > 0) {
    events = [...events, ...stampTurnEvents(post.events, nextTurnCounter)].slice(
      -5000
    );
  }

  // Stage 2 Wave 1 -> Wave 2 (SENTINEL-4) in the SAME battle, allies keep exact HP/SP/statuses
  const aliveEnemiesNow = units.filter((u) => u.side === 'enemy' && u.alive);
  const aliveAlliesNow = units.filter((u) => u.side === 'ally' && u.alive);
  if (
    raid.stage === 2 &&
    !raid.wave2Spawned &&
    aliveEnemiesNow.length === 0 &&
    aliveAlliesNow.length > 0
  ) {
    const wave2Battle = spawnRaidStage2Wave2(
      {
        ...battle,
        units,
        raid,
        log,
        turnOrder,
      },
      pilot,
      adminConfig
    );
    units = wave2Battle.units;
    raid = wave2Battle.raid!;
    log = wave2Battle.log;
    turnOrder = wave2Battle.turnOrder;
    enemySize = wave2Battle.enemySize;
    selectedTargetId = wave2Battle.selectedTargetId;
  }

  return {
    units,
    raid,
    log,
    popups,
    events,
    turnOrder,
    enemySize,
    selectedTargetId,
  };
}

function finalizeRaidOutcome(
  state: GameStoreState,
  battle: BattleState,
  updatedUnits: CombatUnit[],
  won: boolean,
  retreated: boolean,
  extraLog = battle.log,
  extraPopups = battle.popups,
  extraFx = battle.fxEvents,
  extraExploded = battle.explodedUnitIds,
  extraEvents = battle.events,
  extraTurnCounter = battle.turnCounter
): Partial<GameStoreState> {
  const raid = battle.raid!;
  const raidsCfg = sanitizeRaidsConfig(state.adminConfig.raids);
  const deployedGearId = battle.deployedGearId;
  const deployedGear = state.pilot.gears[deployedGearId];
  const progress = getPilotRaidProgress(state.pilot, raid.raidId);
  const activeRun = progress.run;
  const worldMonthIndex = getRaidWorldMonthIndex(state.pilot, state.adminConfig);
  const preview = getRaidRewardPreview(raid.raidId, raid.mk, raid.mode, {
    pilot: state.pilot,
    adminConfig: state.adminConfig,
    playerLevel: deployedGear.level,
    worldMonthIndex,
    nowMs: battle.startedAtMs,
    worldDay: battle.startedAtWorldDay ?? state.pilot.worldClock?.worldDay,
  });

  let expGained = 0;
  let creditsGained = 0;
  let warPointsGained = 0;
  let ifPointsGained = 0;
  let bonusWinApplied = false;
  let bonusWinMult = 1;
  let nextStageIfPaid = activeRun?.stageIfPaid ?? 0;
  let droppedItems: ItemInstance[] = [];
  let nextConsumables = state.pilot.consumables;
  let boxesGranted: Array<{ id: string; qty: number }> = [];
  let skillChestsGranted = { active: 0, passive: 0 };

  if (won) {
    const ifRes = computeStageIfPointsPayout(
      preview,
      raid.stage,
      activeRun?.stageIfPaid ?? 0
    );
    ifPointsGained = ifRes.ifPointsGained;
    bonusWinApplied = ifRes.bonusWinApplied;
    bonusWinMult = ifRes.bonusWinMult;
    nextStageIfPaid = ifRes.nextStageIfPaid;

    if (raid.stage === 3) {
      expGained = preview.stage3Exp;
      creditsGained = preview.stage3Credits;
      warPointsGained = preview.stage3WarPoints;
      const drops = rollRaidStage3Drops(preview, nextConsumables ?? [], {
        playerLevel: deployedGear.level,
        playerClassId: deployedGear.classId,
        adminConfig: state.adminConfig,
      });
      droppedItems = [drops.equipmentDrop];
      nextConsumables = drops.consumables;
      boxesGranted = drops.boxesGranted;
      skillChestsGranted = drops.skillChestsGranted;
    } else {
      const normalKill = calculateBattleRewards(
        updatedUnits,
        true,
        state.adminConfig.rewardMultiplier,
        undefined,
        true,
        state.adminConfig,
        deployedGear.level,
        false,
        0
      );
      expGained = Math.max(
        0,
        Math.round(
          normalKill.expGained *
            Math.max(0, 1 + preview.additivePct.expPct / 100)
        )
      );
      creditsGained = Math.max(
        0,
        Math.round(
          normalKill.creditsGained *
            Math.max(0, 1 + preview.additivePct.creditsPct / 100)
        )
      );
      warPointsGained = Math.max(
        0,
        Math.round(
          normalKill.warPointsGained *
            Math.max(0, 1 + preview.additivePct.wpPct / 100)
        )
      );
    }
  }

  // Apply EXP only to deployed GEAR; NO repair fee, NO retreat penalty, NO defeat EXP penalty!
  const levelResult = applyExpToGear(deployedGear, expGained, { won });
  const { nextActiveBuffs } = decrementActiveBuffsAfterBattle(
    state.pilot.activeBuffs,
    state.pilot.activeExpBoostBattles
  );

  let nextPilot: PilotAccount = {
    ...state.pilot,
    credits: state.pilot.credits + creditsGained,
    warPoints: state.pilot.warPoints + warPointsGained,
    ifPoints: Math.max(0, Math.floor(state.pilot.ifPoints ?? 0)) + ifPointsGained,
    consumables: nextConsumables,
    inventory:
      droppedItems.length > 0
        ? [...state.pilot.inventory, ...droppedItems]
        : state.pilot.inventory,
    gears: {
      ...state.pilot.gears,
      [deployedGearId]: levelResult.updatedGear,
    },
    activeBuffs: nextActiveBuffs,
    activeExpBoostBattles: 0,
  };

  let runEnded = false;
  let missionFailed = false;
  let barDeltaPct = 0;
  let barAfterPct = progress.barPct;
  let unlockedNewMk: number | null = null;
  let unlockedRaidId: RaidId | null = null;

  if (won) {
    const winRes = onStageWin(nextPilot, state.adminConfig, {
      raidId: raid.raidId,
      stageIfPaid: nextStageIfPaid,
      consumeBonusWinKey:
        raid.stage === 3 && bonusWinApplied ? preview.bonusWin.key : null,
    });
    nextPilot = winRes.pilot;
    runEnded = winRes.runEnded;
    barDeltaPct = winRes.barDeltaPct;
    barAfterPct = winRes.barAfterPct;
    unlockedNewMk = winRes.unlockedNewMk;
    unlockedRaidId = winRes.unlockedRaidId;
    if (winRes.unlockedNewMk && winRes.unlockNewsVi) {
      nextPilot = {
        ...nextPilot,
        worldNews: [
          ...(nextPilot.worldNews ?? []),
          {
            day: Math.floor(nextPilot.worldClock?.worldDay ?? 0),
            kind: 'raid' as const,
            sectorId: '',
            otherId: raid.raidId,
            params: {
              raidUnlockMk: winRes.unlockedNewMk,
              textVi: winRes.unlockNewsVi,
              textEn: winRes.unlockNewsEn ?? winRes.unlockNewsVi,
            },
          },
        ].slice(-120),
      };
    }
  } else {
    const lossRes = onStageLoss(nextPilot, state.adminConfig, {
      raidId: raid.raidId,
    });
    nextPilot = lossRes.pilot;
    runEnded = lossRes.runEnded;
    missionFailed = lossRes.missionFailed;
    barDeltaPct = lossRes.barDeltaPct;
    barAfterPct = lossRes.barAfterPct;
  }

  const enemies = updatedUnits.filter((u) => u.side === 'enemy');
  const aliveAllies = updatedUnits.filter((u) => u.side === 'ally' && u.alive);
  const simLossesAfter =
    getPilotRaidProgress(nextPilot, raid.raidId).simLosses[
      makeRaidSimLossKey(raid.mk, raid.mode)
    ] ?? 0;
  const raidSummary: BattleRaidSummary = {
    raidId: raid.raidId,
    mk: raid.mk,
    mode: raid.mode,
    stage: raid.stage,
    tryNo: raid.tryNo,
    maxTry: raidsCfg.maxTry,
    runEnded,
    missionFailed,
    lossReason: raid.lossReason ?? null,
    ifPointsGained,
    bonusWinApplied,
    bonusWinMult,
    boxesGranted,
    skillChestsGranted,
    barDeltaPct,
    barAfterPct,
    unlockedNewMk,
    won,
    triesLeft: runEnded
      ? 0
      : won
        ? raidsCfg.maxTry
        : Math.max(0, raidsCfg.maxTry - raid.tryNo),
    ifPointsRun: nextStageIfPaid,
    simDataPctBefore: raid.simDataPct,
    simDataPctAfter: simLossesAfter * raidsCfg.simDataPctPerLoss,
    gearRangeBefore: getRaidNpcGearRange(
      state.pilot,
      raid.simLosses,
      state.adminConfig
    ).range,
    gearRangeAfter: getRaidNpcGearRange(
      state.pilot,
      simLossesAfter,
      state.adminConfig
    ).range,
    barBeforePct: progress.barPct,
    unlockedRaidId,
  };

  return {
    pilot: nextPilot,
    hasSaveData: true,
    battle: {
      ...battle,
      units: updatedUnits,
      turnCounter: extraTurnCounter,
      log: extraLog,
      events: extraEvents,
      roundSnapshots: appendRoundSnapshot(
        battle.roundSnapshots,
        battle.round,
        updatedUnits
      ),
      popups: extraPopups,
      fxEvents: extraFx,
      explodedUnitIds: extraExploded,
      isResolving: false,
      summary: {
        outcome: won ? 'victory' : 'defeat',
        retreated,
        kind: 'raid',
        sourceId: battle.sourceId ?? null,
        deployedGearId,
        sectorId: battle.sectorId,
        rounds: battle.round,
        expGained,
        creditsGained,
        warPointsGained,
        baseCaptureBonusWp: 0,
        supportExpPct: 0,
        supportCreditPct: 0,
        repairFee: 0,
        repairFeeGross: 0,
        repairSubsidy: 0,
        repairFree: true,
        retreatPenaltyExp: 0,
        retreatPenaltyCredit: 0,
        retreatPenaltyWp: 0,
        defeatPenaltyExp: 0,
        expBeforePenalty: levelResult.updatedGear.exp,
        leveledUp: levelResult.leveledUp,
        previousLevel: levelResult.previousLevel,
        newLevel: levelResult.newLevel,
        statPointsGained: levelResult.statPointsGained,
        battlesToNextLevel: estimateBattlesToNextLevel(
          levelResult.updatedGear,
          Math.max(1, expGained)
        ),
        unlockedSectorId: null,
        enemiesDestroyed: enemies.filter((e) => !e.alive).length,
        totalEnemies: enemies.length,
        alliesSurviving: aliveAllies.length,
        totalAllies: updatedUnits.filter((u) => u.side === 'ally').length,
        allySize:
          battle.allySize ??
          updatedUnits.filter((u) => u.side === 'ally').length,
        enemySize: battle.enemySize ?? enemies.length,
        droppedItems,
        raid: raidSummary,
      },
    },
  };
}

/** Leaving an unfinished raid battle costs one try, exactly like a retreat; any other state changes nothing. */
function settleLeftRaidBattle(state: GameStoreState): PilotAccount {
  const { battle } = state;
  if (!battle?.raid || battle.summary) return state.pilot;
  return (
    finalizeRaidOutcome(state, battle, battle.units, false, true).pilot ??
    state.pilot
  );
}

function finalizeBattleOutcome(
  state: GameStoreState,
  battle: BattleState,
  updatedUnits: CombatUnit[],
  won: boolean,
  retreated: boolean,
  extraLog = battle.log,
  extraPopups = battle.popups,
  extraFx = battle.fxEvents,
  extraExploded = battle.explodedUnitIds,
  extraEvents = battle.events,
  extraTurnCounter = battle.turnCounter
): Partial<GameStoreState> {
  const battleKind: BattleKind = battle.kind ?? 'assault';
  if (battleKind === 'raid' && battle.raid) {
    return finalizeRaidOutcome(
      state,
      battle,
      updatedUnits,
      won,
      retreated,
      extraLog,
      extraPopups,
      extraFx,
      extraExploded,
      extraEvents,
      extraTurnCounter
    );
  }
  const kindRule = BATTLE_KIND_RULES[battleKind];
  const deployedGearId = battle.deployedGearId;
  const deployedGear = state.pilot.gears[deployedGearId];
  const alreadyCaptured = state.pilot.capturedSectorIds.includes(battle.sectorId);
  const rawAssaultBattleForce = summarizeAssaultForceFromUnits(updatedUnits);
  const assaultBattleForce =
    (battle.admiralContext?.siegeDamageBonusPct ?? 0) !== 0
      ? {
          ...rawAssaultBattleForce,
          siegeDealtBonusPct: battle.admiralContext!.siegeDamageBonusPct,
        }
      : rawAssaultBattleForce;
  const siegeCapturePreview = applyBattleBaseConsequences(
    state.pilot,
    battle.sectorId,
    won,
    battleKind,
    state.adminConfig.baseSiege,
    state.adminConfig.nation,
    state.adminConfig.baseLife,
    assaultBattleForce,
    state.adminConfig.baseBuffs,
    state.adminConfig.baseCapture,
    state.adminConfig.baseTypes,
    state.adminConfig.nationBuffs
  );
  const effectiveAlreadyCaptured =
    kindRule.capturesOnWin && siegeCapturePreview.capturedFreshly
      ? alreadyCaptured
      : true;
  const effectiveRewardMult =
    state.adminConfig.rewardMultiplier * (battle.rewardMult ?? 1);
  const revengeRewardBonus = getRevengeBattleBonus(
    state.pilot,
    state.adminConfig.nationBuffs
  );

  const rewards = calculateBattleRewards(
    updatedUnits,
    won,
    effectiveRewardMult,
    battle.sectorId,
    effectiveAlreadyCaptured,
    state.adminConfig,
    deployedGear.level,
    retreated,
    revengeRewardBonus.cmdExpPct
  );
  // Active EXP buff card multiplier
  const activeBuffsBeforeBattle = sanitizePilotActiveBuffs(
    state.pilot.activeBuffs,
    state.pilot.activeExpBoostBattles
  );
  const expBuffEntry = activeBuffsBeforeBattle.exp;
  const expBuffPct =
    expBuffEntry && expBuffEntry.battles > 0
      ? getBuffCardPercent('exp', expBuffEntry.tier, state.adminConfig)
      : 0;
  const preEventExpGained =
    expBuffPct > 0
      ? Math.round(rewards.expGained * (1 + expBuffPct / 100))
      : rewards.expGained;

  // Global Events reward & dropRate modifiers — applied ONCE here in the finalize path
  const eventNowMs = battle.startedAtMs ?? Date.now();
  const eventWorldDay =
    battle.startedAtWorldDay ?? state.pilot.worldClock?.worldDay;
  const eventRewards = applyEventModifiersToBattleRewards(
    {
      expGained: preEventExpGained,
      creditsGained: rewards.creditsGained,
      warPointsGained: rewards.warPointsGained,
      fullVictoryExp: rewards.fullVictoryExp,
    },
    {
      pilot: state.pilot,
      adminConfig: state.adminConfig,
      battleKind: battle.kind,
      sectorId: battle.sectorId,
      nowMs: eventNowMs,
      worldDay: eventWorldDay,
      won,
    }
  );
  const starterSupportCfg = sanitizeStarterSupportConfig(
    state.adminConfig?.starterSupport
  );
  const starterSupportWorldLevel = getEffectiveStarterSupportWorldLevel(
    state.pilot,
    state.adminConfig
  );
  const starterSupportMaxLevel = getStarterSupportMaxLevel(
    starterSupportCfg,
    starterSupportWorldLevel
  );
  const starterSupportCalc = isStarterSupportActive(
    starterSupportCfg,
    deployedGear.level,
    starterSupportWorldLevel
  )
    ? (() => {
        const battleStats = aggregateBattleStats(
          updatedUnits,
          extraEvents,
          battle.roundSnapshots,
          battle.round
        );
        const playerStat = battleStats.units.find((u) => u.isPlayer);
        const hpLost = playerStat ? playerStat.damageTakenHp : 0;
        return computeStarterSupportExp(
          {
            hpLost,
            won,
            retreated,
            winExp: rewards.expGained,
          },
          starterSupportCfg
        );
      })()
    : null;
  const starterSupportSummary =
    starterSupportCalc && starterSupportCalc.total > 0
      ? {
          hpLost: starterSupportCalc.hpLost,
          lossPart: starterSupportCalc.lossPart,
          winPart: starterSupportCalc.winPart,
          total: starterSupportCalc.total,
          maxLevel: starterSupportMaxLevel,
        }
      : undefined;

  const effectiveExpGained =
    eventRewards.expGained + (starterSupportSummary?.total ?? 0);
  const isPirateEventBattle =
    battleKind === 'event' && isPirateIncidentId(battle.sourceId);
  const pirateBaseBuffMods =
    won && isPirateEventBattle
      ? getBaseBuffMods(
          state.pilot,
          battle.sectorId,
          'pirate',
          state.adminConfig.baseBuffs,
          true,
          state.adminConfig.baseCapture
        )
      : null;
  const pirateCreditBonusPct =
    pirateBaseBuffMods &&
    pirateBaseBuffMods.holderSide === 'ally' &&
    pirateBaseBuffMods.pirateCreditPct > 0
      ? pirateBaseBuffMods.pirateCreditPct
      : 0;
  const admiralCreditBonusPct =
    won && (battle.admiralContext?.creditBonusPct ?? 0) > 0
      ? battle.admiralContext!.creditBonusPct
      : 0;
  const totalCreditBonusPct = pirateCreditBonusPct + admiralCreditBonusPct;
  const effectiveCreditsGained =
    totalCreditBonusPct > 0
      ? Math.round(
          eventRewards.creditsGained * (1 + totalCreditBonusPct / 100)
        )
      : eventRewards.creditsGained;
  const effectiveWpGained = eventRewards.warPointsGained;

  const droppedItems = rollBattleItemDrops(
    updatedUnits.filter((u) => u.side === 'enemy'),
    battle.sectorId,
    deployedGear.level,
    won,
    Math.random,
    state.adminConfig?.itemLevels,
    state.adminConfig?.moduleDrop,
    eventRewards.dropRateMult
  );

  // Per-Gear EXP: ONLY the deployed Gear receives EXP & battle record!
  const levelResult = applyExpToGear(deployedGear, effectiveExpGained, { won });
  const postRewardCredits = state.pilot.credits + effectiveCreditsGained;
  const postRewardWp = state.pilot.warPoints + effectiveWpGained;

  // Order in finalizeBattleOutcome: rewards -> retreat/defeat penalty -> repair fee (defeat or retreat; victory never)
  const retreatPenalty =
    !won && retreated
      ? computeRetreatPenalty(
          levelResult.updatedGear.level,
          levelResult.updatedGear.exp,
          postRewardCredits,
          postRewardWp,
          state.adminConfig?.battlePenalty
        )
      : {
          expPenalty: 0,
          creditPenalty: 0,
          wpPenalty: 0,
          nextExp: levelResult.updatedGear.exp,
          nextCredits: postRewardCredits,
          nextWarPoints: postRewardWp,
        };
  const defeatPenalty =
    !won && !retreated
      ? computeDefeatExpPenalty(
          levelResult.updatedGear.level,
          levelResult.updatedGear.exp,
          state.adminConfig?.battlePenalty
        )
      : {
          expPenalty: 0,
          nextExp: retreatPenalty.nextExp,
          free: true,
        };
  const gearAfterPenalty = {
    ...levelResult.updatedGear,
    exp: !won && !retreated ? defeatPenalty.nextExp : retreatPenalty.nextExp,
  };

  const repairCheck = !won
    ? computeRepairFee(
        retreated ? 'retreat' : 'defeat',
        gearAfterPenalty.level,
        retreatPenalty.nextCredits,
        updatedUnits,
        state.adminConfig?.battlePenalty
      )
    : { fee: 0, subsidy: 0, payable: 0, free: false };
  const repairPaid = repairCheck.free
    ? 0
    : Math.min(Math.max(0, retreatPenalty.nextCredits), repairCheck.payable);
  const finalCredits = Math.max(0, retreatPenalty.nextCredits - repairPaid);
  const finalWarPoints = Math.max(0, retreatPenalty.nextWarPoints);

  const battlesToNextLevel = estimateBattlesToNextLevel(
    gearAfterPenalty,
    eventRewards.fullVictoryExp
  );

  // Record base capture only when siege pool actually breaks; unlockedSectorIds is cumulative visibility history (never shrinks)
  let nextCapturedSectors = state.pilot.capturedSectorIds;
  if (siegeCapturePreview.capturedFreshly && !alreadyCaptured) {
    nextCapturedSectors = [...state.pilot.capturedSectorIds, battle.sectorId];
  }

  const { nextActiveBuffs } = decrementActiveBuffsAfterBattle(
    state.pilot.activeBuffs,
    state.pilot.activeExpBoostBattles
  );
  const nextEventState = decrementCombatEventsAfterBattle(
    state.pilot.eventState,
    state.adminConfig,
    {
      won,
      retreated,
      turnCounter: extraTurnCounter,
      sectorId: battle.sectorId,
      nowMs: eventNowMs,
      worldDay: eventWorldDay,
    }
  );

  const pilotWithBaseRewards: PilotAccount = {
    ...state.pilot,
    credits: finalCredits,
    warPoints: finalWarPoints,
    inventory: [...droppedItems, ...state.pilot.inventory],
    gears: {
      ...state.pilot.gears,
      [deployedGearId]: gearAfterPenalty,
    },
    unlockedSectorIds: state.pilot.unlockedSectorIds,
    capturedSectorIds: nextCapturedSectors,
    activeBuffs: nextActiveBuffs,
    activeExpBoostBattles: undefined,
    eventState: nextEventState,
    lastBattleSectorId: battle.sectorId,
  };
  const basePilotBeforeConsequences = pilotWithBaseRewards;
  const totalCreditsGained = effectiveCreditsGained;

  // Capture raid source before applyBattleBaseConsequences clears underAttack/attackFromSectorId
  const raidSourceBeforeBattle =
    state.pilot.baseStates?.[battle.sectorId]?.underAttack
      ? state.pilot.baseStates[battle.sectorId].attackFromSectorId
      : null;

  // Freshly captured bases start Damaged (assault only when siege pool breaks); repelled raids clear alert (defend only); bonus missions paid (assault/defend)
  const baseConseq = applyBattleBaseConsequences(
    basePilotBeforeConsequences,
    battle.sectorId,
    won,
    battleKind,
    state.adminConfig.baseSiege,
    state.adminConfig.nation,
    state.adminConfig.baseLife,
    assaultBattleForce,
    state.adminConfig.baseBuffs,
    state.adminConfig.baseCapture,
    state.adminConfig.baseTypes,
    state.adminConfig.nationBuffs
  );
  const battleEnemyLevels = updatedUnits
    .filter((u) => u.side === 'enemy' && !u.isStructure)
    .map((u) => Math.max(1, Math.round(u.level || 1)));
  const battleAllyLevels = updatedUnits
    .filter((u) => u.side === 'ally' && !u.isStructure)
    .map((u) => Math.max(1, Math.round(u.level || 1)));
  const battleFundRes = applyBattleFund(
    baseConseq.pilot,
    {
      sectorId: battle.sectorId,
      kind: battleKind,
      valueCr: rewards.fullVictoryCredits,
      valueWp: rewards.fullVictoryWp,
      won,
      retreated,
      enemyLevels: battleEnemyLevels,
    },
    state.adminConfig,
    Math.random
  );
  const pilotAfterBattleFund =
    !won &&
    ((battleKind === 'assault' &&
      getSectorFaction(battleFundRes.pilot, battle.sectorId) === 'hostile') ||
      battleKind === 'defend')
      ? applyEnemyBattleFund(
          battleFundRes.pilot,
          {
            sectorId: battle.sectorId,
            kind: battleKind,
            valueCr: rewards.fullVictoryCredits,
            valueWp: rewards.fullVictoryWp,
            won: true,
            retreated: false,
            enemyLevels: battleAllyLevels,
          },
          state.adminConfig,
          Math.random
        ).pilot
      : battleFundRes.pilot;
  const ourBattleGearCount = Math.max(
    1,
    updatedUnits.filter(
      (u) => u.side === 'ally' && !u.isStructure && !u.archetype
    ).length
  );
  const baseLifeSanitized = sanitizeBaseLifeConfig(state.adminConfig.baseLife);
  const pilotAfterLifeBattle = applyPostBattleGarrisonConsequences(
    pilotAfterBattleFund,
    updatedUnits,
    battle.sectorId,
    battleKind,
    won,
    baseLifeSanitized,
    battle.sourceId ?? undefined,
    state.adminConfig.baseBuffs,
    battle.forceRef,
    state.adminConfig.gearRecovery,
    state.adminConfig.baseTypes,
    state.adminConfig.nationBuffs
  );
  // BR-18a ITEM 3: Settle fleet losses to each fleet's BR-11 pool and clear in_battle status
  const battleFleetIds = Array.from(
    new Set(
      updatedUnits
        .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
        .filter((id): id is string => Boolean(id))
    )
  );
  const battleSettlementDay = Math.max(
    0,
    Math.floor(battle.startedAtWorldDay ?? state.pilot.worldClock?.worldDay ?? 0)
  );
  const manualBattleType: FleetBattleType = (() => {
    if (isPirateEventBattle) return 'pirate';
    if (battleKind === 'defend') return 'defend';
    if (battleKind === 'assault') return 'attack';
    if (battleKind === 'patrol') return 'patrol';
    if (battleKind === 'mission' && battle.sourceId) {
      const mKind = state.pilot.baseStates?.[
        battle.sectorId
      ]?.life?.missions?.find((m) => m.id === battle.sourceId)?.kind;
      if (mKind === 'tuan_tra') return 'patrol';
      if (mKind === 'ho_tong') return 'escort';
      if (mKind === 'truy_quet') return 'pirate';
    }
    return 'other';
  })();
  const pilotAfterFleetSettlement =
    battleFleetIds.length > 0
      ? settlePostBattleFleetLosses(
          pilotAfterLifeBattle,
          updatedUnits,
          battleSettlementDay,
          state.adminConfig,
          battleFleetIds,
          battle.sectorId,
          {
            won,
            battleType: manualBattleType,
            cr: Math.max(0, Math.round(effectiveCreditsGained)),
            wp: Math.max(0, Math.round(effectiveWpGained)),
            exp: Math.max(0, Math.round(effectiveExpGained)),
            isManual: true,
          }
        ).pilot
      : pilotAfterLifeBattle;
  const pilotAfterAdmiralOutcome = recordBattleOutcomeForAdmirals(
    pilotAfterFleetSettlement,
    battle.sectorId,
    won ? 'ally' : 'enemy',
    state.adminConfig.admirals
  );
  // BR-5 ITEM 2 + BR-15 ITEM 2 & ITEM 5: Record Capital Guard, base buffs, and chỉ huy Revenge streak
  const pilotAfterBaseBuffs = (() => {
    const battleDay = battleSettlementDay;
    let nextP = pilotAfterAdmiralOutcome;

    if (!baseConseq.capturedFreshly) {
      const holderFactionBefore =
        state.pilot.baseStates?.[battle.sectorId]?.faction ??
        getMapNodeById(battle.sectorId)?.initialFaction ??
        'hostile';
      // BR-15 ITEM 2: Thủ vệ Thủ đô defence battle at a capital (before addBaseBuffEvent so alertRankMult applies immediately)
      if (
        !isPirateEventBattle &&
        isCapitalSector(battle.sectorId) &&
        ((holderFactionBefore === 'allied' && battleKind === 'defend') ||
          (holderFactionBefore === 'hostile' && battleKind === 'assault'))
      ) {
        const defenderWon = holderFactionBefore === 'allied' ? won : !won;
        nextP = recordCapitalDefenceBattle(
          nextP,
          battle.sectorId,
          holderFactionBefore,
          defenderWon,
          battleDay,
          state.adminConfig.nationBuffs,
          { newsSize: baseLifeSanitized.newsSize }
        ).pilot;
      }

      const holderOutcome = resolvePlayerBattleHolderOutcome(
        holderFactionBefore,
        won,
        retreated
      );
      nextP = addBaseBuffEvent(
        nextP,
        battle.sectorId,
        {
          type: 'battle',
          source: isPirateEventBattle ? 'pirate' : 'player',
          holderOutcome,
          battleKind: isPirateEventBattle ? 'pirate' : battleKind,
          isPirate: isPirateEventBattle,
        },
        battleDay,
        state.adminConfig.baseBuffs,
        state.adminConfig.nation,
        state.adminConfig.nationBuffs
      );
      if (
        baseConseq.siegeResult &&
        baseConseq.siegeResult.hpAfter < baseConseq.siegeResult.hpBefore &&
        baseConseq.siegeResult.maxHp > 0
      ) {
        nextP = addBaseBuffEvent(
          nextP,
          battle.sectorId,
          {
            type: 'siege',
            hpBefore: baseConseq.siegeResult.hpBefore,
            hpAfter: baseConseq.siegeResult.hpAfter,
            maxHp: baseConseq.siegeResult.maxHp,
            fromNpcClash: false,
          },
          battleDay,
          state.adminConfig.baseBuffs,
          state.adminConfig.nation,
          state.adminConfig.nationBuffs
        );
      }
    }

    // BR-15 ITEM 5: Phục thù (chỉ huy battles only; never BR-12 auto runs)
    nextP = recordCommanderBattleRevenge(
      nextP,
      won,
      battle.sectorId,
      battleDay,
      state.adminConfig.nationBuffs,
      { newsSize: baseLifeSanitized.newsSize }
    ).pilot;

    return nextP;
  })();
  const pilotAfterPirateClear =
    won && battleKind === 'event' && battle.sourceId
      ? clearPirateIncidentById(pilotAfterBaseBuffs, battle.sourceId)
      : pilotAfterBaseBuffs;
  let pilotAfterMissionWin =
    won && battleKind === 'mission' && battle.sourceId
      ? applyMissionBattleWin(
          pilotAfterPirateClear,
          battle.sourceId,
          state.adminConfig.baseLife,
          undefined,
          ourBattleGearCount,
          state.adminConfig
        )
      : pilotAfterPirateClear;

  // EVENT2-A: If player lost a convoy ambush ho_tong mission, reduce convoy cargo by ambushLossCargoPct
  if (!won && battleKind === 'mission' && battle.sourceId) {
    const failedMission = state.pilot.baseStates?.[
      battle.sectorId
    ]?.life?.missions?.find((m) => m.id === battle.sourceId);
    if (failedMission?.kind === 'ho_tong' && failedMission.convoyId) {
      pilotAfterMissionWin = resolveConvoyAmbushResult(
        pilotAfterMissionWin,
        failedMission.convoyId,
        false,
        battleSettlementDay,
        state.adminConfig
      ).pilot;
    } else if (
      failedMission?.kind === 'ho_tong_gear' &&
      failedMission.gearShipmentId
    ) {
      pilotAfterMissionWin = resolveGearShipmentAmbushResult(
        pilotAfterMissionWin,
        failedMission.gearShipmentId,
        false,
        battleSettlementDay,
        state.adminConfig
      ).pilot;
    }
  }

  // EVENT2-A: If player joined a phan_cong assault directly and won, apply 25% siege HP (shield first)
  if (won && battle.counterAttackOpId) {
    pilotAfterMissionWin = resolveCounterAttackMissionWin(
      pilotAfterMissionWin,
      battle.counterAttackOpId,
      battleSettlementDay,
      state.adminConfig
    ).pilot;
  }

  // EVENT2-B/C: Settle Fleet Event battle (pool updates, leader HP carry-over, kill/retreat)
  if (battle.fleetEventId) {
    const enemyKilled = battle.units.filter(
      (u) => u.side === 'enemy' && (!u.alive || u.hp <= 0)
    ).length;
    const allyDestroyed = battle.units.filter(
      (u) => u.side === 'ally' && (!u.alive || u.hp <= 0)
    ).length;
    const leaderUnit = battle.units.find(
      (u) => u.side === 'enemy' && u.fleetEventId === battle.fleetEventId
    );
    const leaderKilled = Boolean(leaderUnit && (!leaderUnit.alive || leaderUnit.hp <= 0));
    const leaderHpPctAfter =
      leaderUnit && leaderUnit.derived.maxHp > 0
        ? Math.round((Math.max(0, leaderUnit.hp) / leaderUnit.derived.maxHp) * 100)
        : undefined;
    const leaderShieldPctAfter =
      leaderUnit && leaderUnit.derived.maxShield > 0
        ? Math.round(
            (Math.max(0, leaderUnit.shield) / leaderUnit.derived.maxShield) * 100
          )
        : undefined;
    const feRes = applyFleetEventBattleOutcome(
      pilotAfterMissionWin,
      battle.fleetEventId,
      {
        won,
        enemyKilled,
        allyDestroyed,
        leaderHpPctAfter,
        leaderShieldPctAfter,
        leaderKilled,
        retreated: Boolean(battle.mothershipRetreated),
      },
      battleSettlementDay,
      state.adminConfig
    );
    pilotAfterMissionWin = feRes.pilot;
  }

  // EVENT2-A: Counter-attack reaction when a raid or assault is repelled (both factions)
  if (won && battleKind === 'defend' && raidSourceBeforeBattle) {
    const reactRes = triggerCounterAttackReaction(
      pilotAfterMissionWin,
      'allied',
      battle.sectorId,
      raidSourceBeforeBattle,
      battleSettlementDay,
      state.adminConfig
    );
    if (reactRes.ok) {
      pilotAfterMissionWin = reactRes.pilot;
    }
  } else if (
    !won &&
    battleKind === 'assault' &&
    getSectorFaction(pilotAfterMissionWin, battle.sectorId) === 'hostile'
  ) {
    const adjAlliedSource = neighbours(battle.sectorId).find(
      (nid) => getSectorFaction(pilotAfterMissionWin, nid) === 'allied'
    );
    if (adjAlliedSource) {
      const reactRes = triggerCounterAttackReaction(
        pilotAfterMissionWin,
        'hostile',
        battle.sectorId,
        adjAlliedSource,
        battleSettlementDay,
        state.adminConfig
      );
      if (reactRes.ok) {
        pilotAfterMissionWin = reactRes.pilot;
      }
    }
  }

  const npcSupplyCfg = sanitizeNpcSupplyConfig(state.adminConfig.npcSupply);
  const pilotAfterSupplyDrain = drainSectorSupply(
    pilotAfterMissionWin,
    battle.sectorId,
    npcSupplyCfg
  );
  const nextUnlockedSectors = mergeVisibleUnlockedSectors(pilotAfterSupplyDrain);
  const nextPilotBase: PilotAccount = ensureIdle(
    {
      ...pilotAfterSupplyDrain,
      unlockedSectorIds: nextUnlockedSectors,
    },
    state.adminConfig.pirates,
    Math.random,
    state.adminConfig
  );

  // Random supply rewards on Victory & Bonus Mission completion (SUP-GEN-a)
  let pilotAfterSupplyRewards = nextPilotBase;
  let supplyDrop: BattleSummary['supplyDrop'] = undefined;
  let missionSupplyDrop: BattleSummary['missionSupplyDrop'] = undefined;
  const supplyRewardLogs: CombatLogEntry[] = [];
  if (won && !retreated) {
    const winSupply = applySupplyRewardGrant(
      pilotAfterSupplyRewards,
      state.adminConfig,
      'victory',
      Math.random
    );
    pilotAfterSupplyRewards = winSupply.pilot;
    if (winSupply.templateId && (winSupply.added > 0 || winSupply.lost > 0)) {
      supplyDrop = {
        templateId: winSupply.templateId,
        qty: winSupply.added,
        ...(winSupply.lost > 0 ? { lostQty: winSupply.lost } : {}),
      };
      if (winSupply.added > 0) {
        supplyRewardLogs.push({
          id: `log_supply_win_${Date.now()}_${extraTurnCounter}`,
          round: battle.round,
          actorName: 'SYSTEM',
          tag: 'SYSTEM' as const,
          templateKey: 'log.supplyDrop' as const,
          params: {
            templateId: winSupply.templateId,
            qty: winSupply.added,
          },
        });
      }
      if (winSupply.lost > 0) {
        supplyRewardLogs.push({
          id: `log_supply_win_lost_${Date.now()}_${extraTurnCounter}`,
          round: battle.round,
          actorName: 'SYSTEM',
          tag: 'SYSTEM' as const,
          templateKey: 'log.supplyDropLost' as const,
          params: {
            templateId: winSupply.templateId,
            lost: winSupply.lost,
            cap: getSupplyStackCap(state.adminConfig),
          },
        });
      }
    }

    const bonusMissionCompleted =
      baseConseq.bonusMissionCredits > 0 ||
      baseConseq.bonusMissionWarPoints > 0 ||
      Boolean(
        kindRule.completesBonusMissionOnWin &&
          state.pilot.activeBonusMission &&
          !state.pilot.activeBonusMission.completed &&
          state.pilot.activeBonusMission.targetSectorId === battle.sectorId &&
          !baseConseq.pilot.activeBonusMission
      );
    if (bonusMissionCompleted) {
      const missionSupply = applySupplyRewardGrant(
        pilotAfterSupplyRewards,
        state.adminConfig,
        'mission',
        Math.random
      );
      pilotAfterSupplyRewards = missionSupply.pilot;
      if (
        missionSupply.templateId &&
        (missionSupply.added > 0 || missionSupply.lost > 0)
      ) {
        missionSupplyDrop = {
          templateId: missionSupply.templateId,
          qty: missionSupply.added,
          ...(missionSupply.lost > 0 ? { lostQty: missionSupply.lost } : {}),
        };
        if (missionSupply.added > 0) {
          supplyRewardLogs.push({
            id: `log_supply_mission_${Date.now()}_${extraTurnCounter}`,
            round: battle.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: 'log.supplyDrop' as const,
            params: {
              templateId: missionSupply.templateId,
              qty: missionSupply.added,
            },
          });
        }
        if (missionSupply.lost > 0) {
          supplyRewardLogs.push({
            id: `log_supply_mission_lost_${Date.now()}_${extraTurnCounter}`,
            round: battle.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: 'log.supplyDropLost' as const,
            params: {
              templateId: missionSupply.templateId,
              lost: missionSupply.lost,
              cap: getSupplyStackCap(state.adminConfig),
            },
          });
        }
      }
    }
  }
  const guardianPostRes = applyPostBattleCapitalGuardianState(
    pilotAfterSupplyRewards,
    {
      sectorId: battle.sectorId,
      kind: battleKind,
      units: updatedUnits,
      sourceId: battle.sourceId,
    },
    state.adminConfig
  );
  if (
    guardianPostRes.rewardResult &&
    guardianPostRes.rewardResult.logEntries.length > 0
  ) {
    for (const entry of guardianPostRes.rewardResult.logEntries) {
      supplyRewardLogs.push({ ...entry, round: battle.round });
    }
  }
  const killedEnemyGuardianUnit = guardianPostRes.enemyGuardianKilled
    ? updatedUnits.find((u) => u.isGuardian && u.side === 'enemy')
    : undefined;
  const guardianKillSummary =
    guardianPostRes.enemyGuardianKilled && guardianPostRes.rewardResult
      ? {
          guardianName:
            killedEnemyGuardianUnit?.name ??
            getCapitalGuardianUnitName(
              'enemy',
              guardianPostRes.pilot,
              state.adminConfig
            ),
          ...guardianPostRes.rewardResult.granted,
          ...(guardianPostRes.rewardResult.skippedNames.length > 0
            ? { skippedNames: guardianPostRes.rewardResult.skippedNames }
            : {}),
        }
      : undefined;
  const nextPilot: PilotAccount = guardianPostRes.pilot;
  const unlockedSectorId =
    nextUnlockedSectors.find(
      (id) => !state.pilot.unlockedSectorIds.includes(id)
    ) ?? null;

  // Auto-restock Credits Shop & WP Market based on restockEveryNBattles cadence
  const nextBattlesUntilRestock = Math.max(0, (state.battlesUntilRestock || 1) - 1);
  const shouldRestock = nextBattlesUntilRestock <= 0 || state.shopStock.length === 0;
  const refreshedShopStock = shouldRestock
    ? generateCategorizedShopStock(
        levelResult.updatedGear.level,
        buildShopOptionsFromState(nextPilot, state.adminConfig)
      )
    : state.shopStock;
  const refreshedSupplyShopStock = shouldRestock
    ? generateSupplyShopStock(
        getMaxGearLevel(nextPilot),
        state.adminConfig,
        SUPPLY_TEMPLATES
      )
    : state.supplyShopStock;
  const refreshedSupplyShopStockWp = shouldRestock
    ? generateSupplyShopStockWp(
        getMaxGearLevel(nextPilot),
        state.adminConfig,
        refreshedSupplyShopStock.length,
        SUPPLY_TEMPLATES
      )
    : state.supplyShopStockWp;
  const refreshedVoucherShopStockWp = shouldRestock
    ? rollVoucherShopStockWp(state.adminConfig)
    : state.voucherShopStockWp;
  const refreshedValueCardStockCredit = shouldRestock
    ? rollValueCardStock('credit', state.adminConfig, state.adminConfig)
    : (state.valueCardStockCredit ?? []);
  const refreshedValueCardStockWp = shouldRestock
    ? rollValueCardStock('wp', state.adminConfig, state.adminConfig)
    : (state.valueCardStockWp ?? []);
  const refreshedCardStocks = shouldRestock
    ? rollCardShopStocks(nextPilot.ownedOpeningCards, state.adminConfig)
    : {
        cardShopStockWp: sanitizeCardShopStock(
          state.cardShopStockWp,
          nextPilot.ownedOpeningCards,
          state.adminConfig
        ),
        cardChestStockWp: sanitizeCardChestStock(
          state.cardChestStockWp,
          nextPilot.ownedOpeningCards,
          state.adminConfig
        ),
      };
  const refreshedCrateShopStockWp = shouldRestock
    ? rollCrateShopStockWp(state.adminConfig)
    : (state.crateShopStockWp ?? []);
  const refreshedCrateShopStockCredit = shouldRestock
    ? rollCrateShopStockCredit(state.adminConfig)
    : (state.crateShopStockCredit ?? []);
  const refreshedBlackMarketOffer = shouldRestock
    ? rollBlackMarketMedalOffer(state.adminConfig)
    : (state.blackMarketOffer ?? null);
  const refreshedSupplyShopRefresh: SupplyShopRefreshState = shouldRestock
    ? { used: 0 }
    : sanitizeSupplyShopRefresh(state.supplyShopRefresh);
  const refreshedWpOffers = shouldRestock
    ? generateWpMarketOffers({
        shipyardBonus: hasOperationalShipyard(nextPilot),
        adminConfig: state.adminConfig,
      })
    : state.wpMarketOffers;

  if (won) soundFx.playVictory();
  else soundFx.playDefeat();

  const enemies = updatedUnits.filter((u) => u.side === 'enemy');
  const aliveAllies = updatedUnits.filter((u) => u.side === 'ally' && u.alive);

  const outcomeVoiced = emitOutcomeVoice(
    {
      ...battle,
      units: updatedUnits,
      log: extraLog,
    },
    won
  );

  // Update Auto-Repeat batch session if active (or stopped manually during current run)
  let nextAutoRepeat = state.autoRepeatSession;
  let nextAutoRepeatToast: AutoRepeatRunToast | null = null;
  let finalLog =
    supplyRewardLogs.length > 0
      ? [...outcomeVoiced.log, ...supplyRewardLogs]
      : outcomeVoiced.log;
  if (baseConseq.siegeResult) {
    const sr = baseConseq.siegeResult;
    finalLog = [
      ...finalLog,
      sr.captured
        ? {
            id: `log_siege_${Date.now()}_${extraTurnCounter}`,
            round: battle.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: 'log.baseSiegeCaptured' as const,
            params: {
              sectorId: sr.sectorId,
            },
          }
        : sr.shieldBefore !== sr.shieldAfter
        ? {
            id: `log_siege_${Date.now()}_${extraTurnCounter}`,
            round: battle.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: 'log.baseSiegeDamaged' as const,
            params: {
              sectorId: sr.sectorId,
              shieldBefore: sr.shieldBefore,
              shieldAfter: sr.shieldAfter,
              hpAfter: sr.hpAfter,
            },
          }
        : {
            id: `log_siege_${Date.now()}_${extraTurnCounter}`,
            round: battle.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: 'log.baseSiegeHpDamaged' as const,
            params: {
              sectorId: sr.sectorId,
              hpBefore: sr.hpBefore,
              hpAfter: sr.hpAfter,
            },
          },
    ];
  }
  if (!won && (repairCheck.free || repairPaid > 0)) {
    finalLog = [
      ...finalLog,
      repairCheck.free
        ? {
            id: `log_repair_${Date.now()}_${extraTurnCounter}`,
            round: battle.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: retreated
              ? ('log.repairFreeRetreat' as const)
              : ('log.repairFreeDefeat' as const),
            params: {},
          }
        : {
            id: `log_repair_${Date.now()}_${extraTurnCounter}`,
            round: battle.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: 'log.repairFee' as const,
            params: { fee: repairPaid },
          },
    ];
  }
  if (
    state.autoRepeatSession &&
    (state.autoRepeatSession.active ||
      state.autoRepeatSession.stopReason === 'manual_stop')
  ) {
    const nextConsecutiveDefeats = won
      ? 0
      : (state.autoRepeatSession.consecutiveDefeats ?? 0) + 1;
    const streakLimit = clampDefeatStreakLimit(
      state.autoRepeatDefeatStreakLimit
    );
    const updatedSession: AutoRepeatSession = {
      ...state.autoRepeatSession,
      completedRuns: state.autoRepeatSession.completedRuns + 1,
      wins: state.autoRepeatSession.wins + (won ? 1 : 0),
      consecutiveDefeats: nextConsecutiveDefeats,
      defeatStreakLimit: streakLimit,
      totalExp: state.autoRepeatSession.totalExp + effectiveExpGained,
      totalCredits: state.autoRepeatSession.totalCredits + totalCreditsGained,
      totalWarPoints:
        state.autoRepeatSession.totalWarPoints + rewards.warPointsGained,
      totalDrops: [...state.autoRepeatSession.totalDrops, ...droppedItems],
    };
    if (state.autoRepeatSession.active) {
      const boxCap = getBoxCapacity(state.adminConfig);
      const stopCheck = shouldStopAutoRepeat(
        updatedSession,
        won ? 'victory' : 'defeat',
        retreated,
        nextPilot.inventory.length,
        boxCap,
        state.autoRepeatDefeatRule,
        streakLimit
      );
      const loopKind: BattleKind = updatedSession.kind ?? battleKind;
      const loopSourceId =
        updatedSession.sourceId !== undefined
          ? updatedSession.sourceId
          : battle.sourceId ?? null;
      const nextValidation = !stopCheck.stop
        ? validateBattleLaunch(
            nextPilot,
            updatedSession.sectorId,
            loopKind,
            loopSourceId,
            state.adminConfig
          )
        : null;
      const shouldStopNow =
        stopCheck.stop || (nextValidation !== null && !nextValidation.allowed);
      if (shouldStopNow) {
        const blockedStopReason: AutoStopReason =
          (loopKind === 'mission' || loopKind === 'event') &&
          nextValidation?.reasonKey === 'map.reason.sourceInactive'
            ? 'source_inactive'
            : 'node_not_contested';
        const finalReason: AutoStopReason | null =
          updatedSession.stopReason ??
          (stopCheck.stop ? stopCheck.reason : blockedStopReason);
        nextAutoRepeat = {
          ...updatedSession,
          active: false,
          stopReason: finalReason,
        };
        nextAutoRepeatToast = null;
        if (finalReason) {
          finalLog = [
            ...finalLog,
            {
              id: `log_repeat_stop_${Date.now()}_${extraTurnCounter}`,
              round: battle.round,
              actorName: 'SYSTEM',
              tag: 'SYSTEM' as const,
              templateKey: 'log.autoRepeatStopped' as const,
              params: {
                reason: finalReason,
                streak: streakLimit,
                max: boxCap,
              },
            },
          ];
        }
      } else {
        nextAutoRepeat = updatedSession;
        nextAutoRepeatToast = {
          id: `loop_toast_${Date.now()}_${updatedSession.completedRuns}`,
          runNumber: updatedSession.completedRuns,
          outcome: won ? 'victory' : 'defeat',
          expGained: effectiveExpGained,
          creditsGained: rewards.creditsGained,
          warPointsGained: rewards.warPointsGained,
          lootCount: droppedItems.length,
        };
      }
    } else {
      nextAutoRepeat = updatedSession;
      nextAutoRepeatToast = null;
    }
  }

  let finalizedResult: Partial<GameStoreState> = {
    pilot: nextPilot,
    shopStock: refreshedShopStock,
    supplyShopStock: refreshedSupplyShopStock,
    supplyShopStockWp: refreshedSupplyShopStockWp,
    voucherShopStockWp: refreshedVoucherShopStockWp,
    valueCardStockCredit: refreshedValueCardStockCredit,
    valueCardStockWp: refreshedValueCardStockWp,
    cardShopStockWp: refreshedCardStocks.cardShopStockWp,
    cardChestStockWp: refreshedCardStocks.cardChestStockWp,
    crateShopStockWp: refreshedCrateShopStockWp,
    crateShopStockCredit: refreshedCrateShopStockCredit,
    blackMarketOffer: refreshedBlackMarketOffer,
    supplyShopRefresh: refreshedSupplyShopRefresh,
    wpMarketOffers: refreshedWpOffers,
    battlesUntilRestock: shouldRestock
      ? SHOP_STOCK_CONFIG.restockEveryNBattles
      : nextBattlesUntilRestock,
    hasSaveData: true,
    autoRepeatSession: nextAutoRepeat,
    autoRepeatToast: nextAutoRepeatToast,
    battle: {
      ...battle,
      units: updatedUnits,
      voice: outcomeVoiced.voice,
      turnCounter: extraTurnCounter,
      log: finalLog,
      events: extraEvents,
      roundSnapshots: appendRoundSnapshot(
        battle.roundSnapshots,
        battle.round,
        updatedUnits
      ),
      popups: extraPopups,
      fxEvents: extraFx,
      explodedUnitIds: extraExploded,
      isResolving: false,
      summary: {
        outcome: won ? 'victory' : 'defeat',
        retreated,
        kind: battleKind,
        sourceId: battle.sourceId ?? null,
        deployedGearId,
        sectorId: battle.sectorId,
        rounds: battle.round,
        expGained: effectiveExpGained,
        creditsGained: totalCreditsGained,
        warPointsGained: effectiveWpGained,
        baseCaptureBonusWp: rewards.baseCaptureBonusWp,
        supportExpPct: rewards.supportExpPct,
        supportCreditPct: rewards.supportCreditPct,
        ...(eventRewards.lines.length > 0
          ? {
              eventBonusLines: eventRewards.lines,
              eventBonusTotals: eventRewards.totals,
            }
          : {}),
        ...(starterSupportSummary
          ? { starterSupport: starterSupportSummary }
          : {}),
        repairFee: repairPaid,
        repairFeeGross: !won ? repairCheck.fee : 0,
        repairSubsidy: !won ? repairCheck.subsidy : 0,
        repairFree: repairCheck.free,
        retreatPenaltyExp: retreatPenalty.expPenalty,
        retreatPenaltyCredit: retreatPenalty.creditPenalty,
        retreatPenaltyWp: retreatPenalty.wpPenalty,
        defeatPenaltyExp: defeatPenalty.expPenalty,
        expBeforePenalty: levelResult.updatedGear.exp,
        leveledUp: levelResult.leveledUp,
        previousLevel: levelResult.previousLevel,
        newLevel: levelResult.newLevel,
        statPointsGained: levelResult.statPointsGained,
        battlesToNextLevel,
        unlockedSectorId,
        enemiesDestroyed: enemies.filter((e) => !e.alive).length,
        totalEnemies: enemies.length,
        alliesSurviving: aliveAllies.length,
        totalAllies: updatedUnits.filter((u) => u.side === 'ally').length,
        allySize:
          battle.allySize ??
          updatedUnits.filter((u) => u.side === 'ally').length,
        enemySize: battle.enemySize ?? enemies.length,
        droppedItems,
        ...(supplyDrop ? { supplyDrop } : {}),
        ...(missionSupplyDrop ? { missionSupplyDrop } : {}),
        ...(baseConseq.siegeResult ? { siegeResult: baseConseq.siegeResult } : {}),
        ...(battleFundRes.summary ? { baseFund: battleFundRes.summary } : {}),
        ...(guardianKillSummary ? { guardianKill: guardianKillSummary } : {}),
      },
    },
  };

  let pilotAfterPending = nextPilot;
  let lifeRaidNotices: RaidStrikeResult[] = [];
  if (state.pendingDays > 0) {
    const baseLifeCfg = sanitizeBaseLifeConfig(state.adminConfig.baseLife);
    if (baseLifeCfg.switches.life) {
      const fallbackStartDay = Math.max(
        0,
        Math.floor(pilotAfterPending.worldClock.worldDay) - state.pendingDays
      );
      const lifeRes = advanceBaseLifeToDay(
        pilotAfterPending,
        baseLifeCfg,
        Math.random,
        fallbackStartDay,
        state.adminConfig.baseSiege,
        state.adminConfig.nation,
        state.adminConfig.worldTime,
        state.adminConfig.baseBuffs,
        state.adminConfig.baseCapture,
        state.adminConfig.baseTypes,
        state.adminConfig.forceCommit,
        state.adminConfig
      );
      pilotAfterPending = lifeRes.pilot;
      lifeRaidNotices = lifeRes.raidNotices;
    } else if (state.adminConfig.nation?.switches?.managers) {
      pilotAfterPending = refreshBaseEffects(
        processManagerTransferArrivals(
          pilotAfterPending,
          Math.floor(pilotAfterPending.worldClock.worldDay),
          state.adminConfig.nation,
          baseLifeCfg
        ),
        state.adminConfig
      );
    }
  }

  const merchantAfterBattle = advanceIntelMerchantToDay(
    pilotAfterPending,
    Math.floor(pilotAfterPending.worldClock.worldDay),
    state.adminConfig,
    Math.random,
    false,
    {
      battleEnded: true,
      fallbackStartDay: Math.max(
        0,
        Math.floor(pilotAfterPending.worldClock.worldDay) - state.pendingDays
      ),
    }
  );
  if (merchantAfterBattle.changed) {
    pilotAfterPending = merchantAfterBattle.pilot;
  }

  if (state.pendingMonthTicks > 0) {
    const flushed = applyQueuedMonthTicks(
      {
        ...state,
        ...finalizedResult,
        pilot: pilotAfterPending,
      },
      state.pendingMonthTicks,
      Math.random
    );
    const mergedRaidNotices =
      lifeRaidNotices.length > 0
        ? [
            ...lifeRaidNotices,
            ...(flushed.patch.lastRaidNotice ?? []),
          ]
        : flushed.patch.lastRaidNotice;
    finalizedResult = {
      ...finalizedResult,
      ...flushed.patch,
      ...(mergedRaidNotices && mergedRaidNotices.length > 0
        ? { lastRaidNotice: mergedRaidNotices }
        : {}),
      pendingMonthTicks: 0,
      pendingDays: 0,
      lastMonthTicks: {
        lastSummary: flushed.lastSummary,
        count: flushed.count,
      },
    };
  } else if (state.pendingDays > 0) {
    finalizedResult = {
      ...finalizedResult,
      ...(pilotAfterPending !== nextPilot ? { pilot: pilotAfterPending } : {}),
      ...(lifeRaidNotices.length > 0
        ? { lastRaidNotice: lifeRaidNotices }
        : {}),
      pendingDays: 0,
    };
  } else if (pilotAfterPending !== nextPilot) {
    finalizedResult = {
      ...finalizedResult,
      pilot: pilotAfterPending,
    };
  }

  if (finalizedResult.pilot) {
    const pilotWithPeaks = updateWorldLevelPeaks(
      finalizedResult.pilot,
      state.adminConfig
    );
    const rookieTick = stepRookieBoostOnWorldDayTick(
      pilotWithPeaks,
      state.adminConfig
    );
    if (rookieTick.pilot !== finalizedResult.pilot) {
      finalizedResult = {
        ...finalizedResult,
        pilot: rookieTick.pilot,
        ...(rookieTick.pushBanner
          ? {
              systemToastQueue: appendSystemBanner(
                state.systemToastQueue,
                ROOKIE_BOOST_BANNER_MSG
              ),
            }
          : {}),
      };
    }
  }

  return finalizedResult;
}

let systemToastSeq = 0;

function appendSystemBanner(
  current: SystemToastBanner[],
  msg: { vi: string; en: string }
): SystemToastBanner[] {
  systemToastSeq += 1;
  const next: SystemToastBanner = {
    id: `sys_${Date.now()}_${systemToastSeq}`,
    textVi: msg.vi,
    textEn: msg.en,
  };
  const combined = [...current, next];
  return combined.length > 3 ? combined.slice(combined.length - 3) : combined;
}

const initialFresh = createFreshCampaignState('Vance', 'striker');
const initialDeviceLoopPrefs = readDeviceLoopPrefs();
const initialDeviceSpeed = readDeviceBattleSpeed();

function launchBattleForSector(
  state: GameStoreState,
  set: (partial: Partial<GameStoreState>) => void,
  sectorId?: string,
  opts?: LaunchBattleOptions
): void {
  // A raid battle still running must be finished or left first
  if (state.battle?.raid && !state.battle.summary) return;
  const targetSectorId = sectorId ?? state.selectedSectorId;
  const activeLoopKind =
    opts?.kind === undefined && state.autoRepeatSession?.active
      ? state.autoRepeatSession.kind
      : undefined;
  const requestedKind = opts?.kind ?? activeLoopKind;
  const requestedSourceId =
    opts?.sourceId !== undefined
      ? opts.sourceId
      : activeLoopKind !== undefined
      ? state.autoRepeatSession?.sourceId ?? null
      : null;

  let validation: ReturnType<typeof validateBattleLaunch>;
  if (requestedKind !== undefined) {
    validation = validateBattleLaunch(
      state.pilot,
      targetSectorId,
      requestedKind,
      requestedSourceId,
      state.adminConfig
    );
  } else {
    const battleOptions = getBattleOptions(
      state.pilot,
      targetSectorId,
      state.adminConfig
    );
    const defaultKind = pickDefaultBattle(battleOptions);
    const defaultOpt =
      defaultKind !== null
        ? battleOptions.find(
            (opt) => opt.kind === defaultKind && opt.allowed
          ) ?? null
        : null;
    if (defaultKind === null || !defaultOpt) {
      validation = {
        allowed: false,
        kind: 'assault',
        sourceId: null,
        reasonKey:
          battleOptions.find((opt) => !opt.allowed && opt.reasonKey)
            ?.reasonKey ?? 'map.reason.notFrontline',
      };
    } else if (defaultOpt.sourceId) {
      validation = validateBattleLaunch(
        state.pilot,
        targetSectorId,
        defaultOpt.kind,
        defaultOpt.sourceId,
        state.adminConfig
      );
    } else {
      validation = {
        allowed: true,
        kind: defaultOpt.kind,
        sourceId: null,
        sizeOverride: defaultOpt.sizeOverride,
      };
    }
  }

  if (!validation.allowed) {
    const reasonKey: BattleOptionReasonKey =
      validation.reasonKey ?? 'map.reason.notFrontline';
    const patch: Partial<GameStoreState> = {
      battleLaunchToast: {
        id: `launch_toast_${Date.now()}`,
        reasonKey,
        sectorId: targetSectorId,
      },
    };
    if (state.autoRepeatSession?.active) {
      const stopReason: AutoStopReason =
        state.autoRepeatSession.stopReason ??
        ((validation.kind === 'mission' || validation.kind === 'event') &&
        reasonKey === 'map.reason.sourceInactive'
          ? 'source_inactive'
          : 'node_not_contested');
      const streakLimit = clampDefeatStreakLimit(
        state.autoRepeatSession.defeatStreakLimit ??
          state.autoRepeatDefeatStreakLimit
      );
      patch.autoRepeatSession = {
        ...state.autoRepeatSession,
        active: false,
        stopReason,
      };
      patch.autoRepeatToast = null;
      if (state.battle) {
        patch.battle = {
          ...state.battle,
          log: [
            ...state.battle.log,
            {
              id: `log_repeat_stop_${Date.now()}_${state.battle.turnCounter}`,
              round: state.battle.round,
              actorName: 'SYSTEM',
              tag: 'SYSTEM' as const,
              templateKey: 'log.autoRepeatStopped' as const,
              params: {
                reason: stopReason,
                streak: streakLimit,
              },
            },
          ],
        };
      }
    }
    set(patch);
    return;
  }

  const effectiveSizeOverride =
    validation.sizeOverride ?? state.adminConfig.battleSizeOverride;
  const effectiveMuster =
    opts?.muster !== undefined
      ? opts.muster
      : state.autoRepeatSession?.active &&
          validation.kind === 'assault' &&
          state.autoRepeatSession.muster?.targetSectorId === targetSectorId
        ? state.autoRepeatSession.muster
        : undefined;
  const effectiveEscortCount =
    opts?.escortCount !== undefined
      ? opts.escortCount
      : state.autoRepeatSession?.active
        ? state.autoRepeatSession.escortCount
        : undefined;
  const effectiveCmdrPick =
    opts?.cmdrPick !== undefined
      ? opts.cmdrPick
      : state.autoRepeatSession?.active
        ? state.autoRepeatSession.cmdrPick
        : undefined;
  // CMDR-SELF-1 ITEM 3: Commander first — cancel self runs of escort/posted fleets before building the battle
  const selfCancelRes = cancelSelfRunsForManualBattle(
    state.pilot,
    targetSectorId
  );
  const pilotForBattle = selfCancelRes.pilot;
  const stateForBattle =
    pilotForBattle !== state.pilot ? { ...state, pilot: pilotForBattle } : state;
  const battleState = createInitialBattleState(
    pilotForBattle,
    targetSectorId,
    Math.random,
    effectiveSizeOverride,
    state.adminConfig,
    validation.kind,
    validation.sourceId,
    validation.rewardMult,
    undefined,
    undefined,
    undefined,
    effectiveMuster,
    effectiveEscortCount,
    effectiveCmdrPick
  );
  soundFx.playConfirm();

  if (state.adminConfig.alwaysWin) {
    const defeatedEnemies = battleState.units.map((u) =>
      u.side === 'enemy'
        ? {
            ...u,
            hp: 0,
            shield: 0,
            alive: false,
            animState: 'destroyed' as const,
          }
        : u
    );
    const outcomePatch = finalizeBattleOutcome(
      stateForBattle,
      battleState,
      defeatedEnemies,
      true,
      false
    );
    set({
      ...outcomePatch,
      selectedSectorId: targetSectorId,
      screen: 'BATTLE',
      battleLaunchToast: null,
      ...(!state.autoRepeatSession?.active
        ? { autoRepeatSession: null, autoRepeatToast: null }
        : {}),
    });
    return;
  }

  const loopAutoConfirmPrestage =
    Boolean(state.autoRepeatSession?.active) &&
    Boolean(battleState.prestage?.active);
  const initialBattle = loopAutoConfirmPrestage
    ? {
        ...battleState,
        prestage: {
          ...battleState.prestage!,
          active: false,
        },
        log: [
          ...battleState.log,
          {
            id: `log_prestage_${Date.now()}_${battleState.turnCounter}`,
            round: battleState.round,
            actorName: 'SYSTEM',
            tag: 'SYSTEM' as const,
            templateKey: 'log.prestageConfirm' as const,
            params: {},
          },
        ],
      }
    : battleState;

  let pilotWithReservations = pilotForBattle;
  if (initialBattle.forceRef && initialBattle.lifeInfo?.forceRows) {
    const allRows = [
      ...initialBattle.lifeInfo.forceRows.ally,
      ...initialBattle.lifeInfo.forceRows.enemy,
    ];
    for (const row of allRows) {
      const nonSpareCount = Math.max(0, row.count - (row.spareCount ?? 0));
      if (
        nonSpareCount > 0 &&
        (FORCE_COMMIT_GROUPS as readonly string[]).includes(row.group)
      ) {
        pilotWithReservations = reserveBaseGear(
          pilotWithReservations,
          row.sectorId,
          row.group as (typeof FORCE_COMMIT_GROUPS)[number],
          nonSpareCount,
          initialBattle.forceRef
        );
      }
    }
  }
  if (initialBattle.forceRef && initialBattle.pendingChiVien?.length) {
    for (const pendingCv of initialBattle.pendingChiVien) {
      if (pendingCv.count > 0) {
        pilotWithReservations = reserveBaseGear(
          pilotWithReservations,
          pendingCv.sourceId,
          'garrison',
          pendingCv.count,
          initialBattle.forceRef
        );
      }
    }
  }
  const launchFleetIds = Array.from(
    new Set(
      initialBattle.units
        .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
        .filter((id): id is string => Boolean(id))
    )
  );
  if (launchFleetIds.length > 0) {
    pilotWithReservations = markFleetsInBattle(
      pilotWithReservations,
      launchFleetIds
    );
  }

  set({
    ...(pilotWithReservations !== state.pilot
      ? { pilot: pilotWithReservations }
      : {}),
    selectedSectorId: targetSectorId,
    battle: initialBattle,
    screen: 'BATTLE',
    hasSaveData: true,
    battleLaunchToast: null,
    ...(!state.autoRepeatSession?.active
      ? { autoRepeatSession: null, autoRepeatToast: null }
      : {}),
  });
}

export type MonthTickStateSlice = Pick<
  GameStoreState,
  | 'pilot'
  | 'adminConfig'
  | 'shopStock'
  | 'supplyShopStock'
  | 'supplyShopStockWp'
  | 'voucherShopStockWp'
  | 'valueCardStockCredit'
  | 'valueCardStockWp'
  | 'cardShopStockWp'
  | 'cardChestStockWp'
  | 'crateShopStockWp'
  | 'crateShopStockCredit'
  | 'blackMarketOffer'
  | 'supplyShopRefresh'
  | 'wpMarketOffers'
>;

export function runMonthTick(
  state: MonthTickStateSlice,
  rng: () => number = Math.random
): { summary: MonthAdvanceSummary; patch: Partial<GameStoreState> } {
  const npcSupplyCfg = sanitizeNpcSupplyConfig(state.adminConfig.npcSupply);
  const rawSummary = advanceCampaignMonth(
    state.pilot,
    npcSupplyCfg.sector.regenPerMonth,
    state.adminConfig.baseSiege,
    state.adminConfig.monthlyEconomy,
    rng,
    state.adminConfig.baseLife,
    state.adminConfig.nation,
    state.adminConfig.worldTime,
    state.adminConfig.baseBuffs,
    state.adminConfig.baseCapture,
    state.adminConfig.baseTypes,
    state.adminConfig.nationBuffs,
    state.adminConfig.capitalGuardian,
    state.adminConfig.pirates
  );
  const pilotAfterPirates = ensureIdle(
    spawnOnMonth(
      rawSummary.pilot,
      state.adminConfig.pirates,
      rng,
      state.adminConfig.baseLife,
      state.adminConfig
    ),
    state.adminConfig.pirates,
    rng,
    state.adminConfig
  );
  const summary: MonthAdvanceSummary = {
    ...rawSummary,
    pilot: pilotAfterPirates,
  };
  const activeGear = summary.pilot.gears[summary.pilot.activeGearId];
  const nextShopStock = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? generateCategorizedShopStock(
        activeGear.level,
        buildShopOptionsFromState(summary.pilot, state.adminConfig)
      )
    : state.shopStock;
  const nextSupplyShopStock = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? generateSupplyShopStock(
        getMaxGearLevel(summary.pilot),
        state.adminConfig,
        SUPPLY_TEMPLATES
      )
    : state.supplyShopStock;
  const nextSupplyShopStockWp = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? generateSupplyShopStockWp(
        getMaxGearLevel(summary.pilot),
        state.adminConfig,
        nextSupplyShopStock.length,
        SUPPLY_TEMPLATES
      )
    : state.supplyShopStockWp;
  const nextVoucherShopStockWp = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? rollVoucherShopStockWp(state.adminConfig)
    : state.voucherShopStockWp;
  const nextValueCardStockCredit = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? rollValueCardStock('credit', state.adminConfig, state.adminConfig)
    : (state.valueCardStockCredit ?? []);
  const nextValueCardStockWp = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? rollValueCardStock('wp', state.adminConfig, state.adminConfig)
    : (state.valueCardStockWp ?? []);
  const nextCardStocks = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? rollCardShopStocks(summary.pilot.ownedOpeningCards, state.adminConfig)
    : {
        cardShopStockWp: sanitizeCardShopStock(
          state.cardShopStockWp,
          summary.pilot.ownedOpeningCards,
          state.adminConfig
        ),
        cardChestStockWp: sanitizeCardChestStock(
          state.cardChestStockWp,
          summary.pilot.ownedOpeningCards,
          state.adminConfig
        ),
      };
  const nextCrateShopStockWp = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? rollCrateShopStockWp(state.adminConfig)
    : (state.crateShopStockWp ?? []);
  const nextCrateShopStockCredit = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? rollCrateShopStockCredit(state.adminConfig)
    : (state.crateShopStockCredit ?? []);
  const nextBlackMarketOffer = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? rollBlackMarketMedalOffer(state.adminConfig)
    : (state.blackMarketOffer ?? null);
  const nextSupplyShopRefresh: SupplyShopRefreshState =
    SHOP_STOCK_CONFIG.restockOnMonthAdvance
      ? { used: 0 }
      : sanitizeSupplyShopRefresh(state.supplyShopRefresh);
  const nextWpOffers = SHOP_STOCK_CONFIG.restockOnMonthAdvance
    ? generateWpMarketOffers({
        shipyardBonus: hasOperationalShipyard(summary.pilot),
        adminConfig: state.adminConfig,
      })
    : state.wpMarketOffers;

  const pilotForMonth =
    SHOP_STOCK_CONFIG.restockOnMonthAdvance &&
    summary.pilot.wpShopRefreshCount !== undefined
      ? { ...summary.pilot, wpShopRefreshCount: 0 }
      : summary.pilot;

  const patch: Partial<GameStoreState> = {
    pilot: pilotForMonth,
    shopStock: nextShopStock,
    supplyShopStock: nextSupplyShopStock,
    supplyShopStockWp: nextSupplyShopStockWp,
    voucherShopStockWp: nextVoucherShopStockWp,
    valueCardStockCredit: nextValueCardStockCredit,
    valueCardStockWp: nextValueCardStockWp,
    cardShopStockWp: nextCardStocks.cardShopStockWp,
    cardChestStockWp: nextCardStocks.cardChestStockWp,
    crateShopStockWp: nextCrateShopStockWp,
    crateShopStockCredit: nextCrateShopStockCredit,
    blackMarketOffer: nextBlackMarketOffer,
    supplyShopRefresh: nextSupplyShopRefresh,
    wpMarketOffers: nextWpOffers,
    battlesUntilRestock: SHOP_STOCK_CONFIG.restockEveryNBattles,
    hasSaveData: true,
    ...(summary.raidResults.length > 0
      ? { lastRaidNotice: summary.raidResults }
      : {}),
  };

  return { summary, patch };
}

function applyQueuedMonthTicks(
  state: MonthTickStateSlice,
  count: number,
  rng: () => number = Math.random
): {
  patch: Partial<GameStoreState>;
  lastSummary: MonthAdvanceSummary | null;
  count: number;
} {
  const safeCount = Math.max(0, Math.floor(count));
  let working: MonthTickStateSlice = state;
  let mergedPatch: Partial<GameStoreState> = {};
  let lastSummary: MonthAdvanceSummary | null = null;

  for (let i = 0; i < safeCount; i++) {
    const res = runMonthTick(working, rng);
    lastSummary = res.summary;
    mergedPatch = {
      ...mergedPatch,
      ...res.patch,
    };
    working = {
      ...working,
      ...res.patch,
      pilot: res.summary.pilot,
    };
  }

  return {
    patch: mergedPatch,
    lastSummary,
    count: safeCount,
  };
}

let activeCatchUpRunId = 0;
let activeCatchUpRunning = false;

export function isWorldCatchUpRunning(): boolean {
  return (
    activeCatchUpRunning || Boolean(useGameStore.getState().worldCatchUp?.active)
  );
}

export function isBattleActive(
  state?: Pick<GameStoreState, 'screen' | 'battle'>
): boolean {
  const target = state ?? useGameStore.getState();
  return (
    target.screen === 'BATTLE' && Boolean(target.battle && !target.battle.summary)
  );
}

/**
 * The config to use after loading a save. With a server the config only comes from there:
 * the copy inside a save may be old, and an admin could publish it again by accident.
 */
function pickImportedConfig(saved: AdminConfig): AdminConfig {
  return (
    getEffectiveOnlineConfigOverride() ??
    (isServerMode() ? useGameStore.getState().adminConfig : saved)
  );
}

export const useGameStore = create<GameStoreState>()(
  persist(
    (set, get) => ({
      ...initialFresh,
      supplyShopStock: initialFresh.supplyShopStock ?? [],
      supplyShopStockWp: initialFresh.supplyShopStockWp ?? [],
      voucherShopStockWp: initialFresh.voucherShopStockWp ?? [],
      valueCardStockCredit: initialFresh.valueCardStockCredit ?? [],
      valueCardStockWp: initialFresh.valueCardStockWp ?? [],
      cardShopStockWp: initialFresh.cardShopStockWp ?? [],
      cardChestStockWp: initialFresh.cardChestStockWp ?? [],
      crateShopStockWp: initialFresh.crateShopStockWp ?? [],
      crateShopStockCredit: initialFresh.crateShopStockCredit ?? [],
      blackMarketOffer: initialFresh.blackMarketOffer ?? null,
      supplyShopRefresh: initialFresh.supplyShopRefresh ?? { used: 0 },
      battleSpeed: initialDeviceSpeed ?? initialFresh.battleSpeed,
      screen: 'TITLE',
      activeTab: 'map',
      hubLastTab: { map: 'map' },
      shopSubTab: 'buy',
      battle: null,
      adminUnlocked: readPersistedAdminUnlock(),
      adminPanelOpen: false,
      libraryWideView: false,
      openBaseScreenId: null,
      autoBattleEnabled: false,
      tacticsModalOpen: false,
      lastRaidNotice: null,
      pendingMonthTicks: 0,
      pendingDays: 0,
      lastMonthTicks: null,
      worldCatchUp: null,
      mapFocusRequest: null,
      mapLaunchRequest: null,
      libraryTarget: null,
      commandTabRequest: null,
      pendingTaskForceDraft: null,
      autoRepeatLimit: 20,
      autoRepeatDefeatRule: initialDeviceLoopPrefs.defeatRule,
      autoRepeatDefeatStreakLimit: initialDeviceLoopPrefs.defeatStreakLimit,
      autoRepeatStopOnDefeat:
        initialDeviceLoopPrefs.defeatRule === 'stop_immediately',
      autoRepeatSession: null,
      autoRepeatToast: null,
      battleLaunchToast: null,
      systemToastQueue: [],
      quickSellUndo: null,
      autoEquipUndo: null,
      hasImportBackup: hasPersistedImportBackup(),

      consumeSystemToasts: () => {
        if (get().systemToastQueue.length > 0) {
          set({ systemToastQueue: [] });
        }
      },

      setLanguage: (language) => {
        soundFx.playClick();
        set({ language });
      },

      setScreen: (screen) => {
        if (isBattleActive(get())) return;
        soundFx.playClick();
        if (screen === 'SHOP') {
          set({
            screen: 'HANGAR',
            activeTab: 'shop',
            libraryWideView: false,
            openBaseScreenId: null,
          });
          return;
        }
        set({
          screen,
          ...(screen !== 'HANGAR'
            ? { libraryWideView: false, openBaseScreenId: null }
            : {}),
        });
      },

      setActiveTab: (activeTab) => {
        const state = get();
        if (isBattleActive(state)) return;
        if (activeTab === 'warehouse' && state.autoRepeatSession?.active) {
          return;
        }
        soundFx.playClick();
        const hub = getHubForTab(activeTab);
        set({
          screen: 'HANGAR',
          activeTab,
          ...(hub ? { hubLastTab: { ...state.hubLastTab, [hub]: activeTab } } : {}),
          ...(activeTab !== 'library' ? { libraryWideView: false } : {}),
          ...(activeTab !== 'map' ? { openBaseScreenId: null } : {}),
        });
      },

      openHub: (hubId) => {
        const state = get();
        if (isBattleActive(state)) return;
        const target = resolveHubTargetTab(hubId, state.hubLastTab, state.adminConfig);
        if (!target) return;
        if (target === 'warehouse' && state.autoRepeatSession?.active) {
          get().setActiveTab('shop');
          return;
        }
        get().setActiveTab(target);
      },

      requestMapLaunch: () => {
        const state = get();
        if (isBattleActive(state)) return;
        soundFx.playClick();
        set({
          screen: 'HANGAR',
          activeTab: 'map',
          hubLastTab: { ...state.hubLastTab, map: 'map' },
          libraryWideView: false,
          mapLaunchRequest: {
            nonce: (state.mapLaunchRequest?.nonce ?? 0) + 1,
          },
        });
      },

      clearMapLaunchRequest: () => set({ mapLaunchRequest: null }),

      setLibraryWideView: (libraryWideView) => {
        set({ libraryWideView });
      },

      openLibraryEntry: (group, id) => {
        const state = get();
        if (isBattleActive(state)) return;
        soundFx.playClick();
        set({
          screen: 'HANGAR',
          activeTab: 'library',
          libraryWideView: false,
          openBaseScreenId: null,
          libraryTarget: {
            group,
            id,
            nonce: (state.libraryTarget?.nonce ?? 0) + 1,
          },
        });
      },

      clearLibraryTarget: () => set({ libraryTarget: null }),

      openCommandSubTab: (tab, fleetId) => {
        const state = get();
        if (isBattleActive(state)) return;
        soundFx.playClick();
        if (tab === 'cmdr' || tab === 'fleet') {
          set({
            screen: 'HANGAR',
            activeTab: 'fleets',
            hubLastTab: { ...state.hubLastTab, command: 'fleets' },
            libraryWideView: false,
            openBaseScreenId: null,
            commandTabRequest: {
              tab,
              ...(fleetId ? { fleetId } : {}),
              nonce: (state.commandTabRequest?.nonce ?? 0) + 1,
            },
          });
          return;
        }
        set({
          screen: 'HANGAR',
          activeTab: 'command',
          hubLastTab: { ...state.hubLastTab, command: 'command' },
          libraryWideView: false,
          openBaseScreenId: null,
          commandTabRequest: {
            tab,
            ...(fleetId ? { fleetId } : {}),
            nonce: (state.commandTabRequest?.nonce ?? 0) + 1,
          },
        });
      },

      clearCommandTabRequest: () => set({ commandTabRequest: null }),

      openTaskForceDispatch: (draft) => {
        const state = get();
        set({
          screen: 'HANGAR',
          activeTab: 'fleets',
          hubLastTab: { ...state.hubLastTab, command: 'fleets' },
          libraryWideView: false,
          openBaseScreenId: null,
          pendingTaskForceDraft: {
            ...draft,
            nonce: (state.pendingTaskForceDraft?.nonce ?? 0) + 1,
          },
        });
      },

      clearPendingTaskForceDraft: () => set({ pendingTaskForceDraft: null }),

      openBaseScreen: (openBaseScreenId) => {
        set({ openBaseScreenId });
      },

      setShopSubTab: (shopSubTab) => {
        soundFx.playClick();
        set({ shopSubTab });
      },

      openWarPointShop: () => {
        if (isBattleActive(get())) return;
        soundFx.playClick();
        set({
          screen: 'HANGAR',
          activeTab: 'shop',
          shopSubTab: 'warpoints',
          libraryWideView: false,
          openBaseScreenId: null,
        });
      },

      startCampaign: (pilotName, starterClassId) => {
        const state = get();
        soundFx.playConfirm();
        if (!state.hasSaveData) {
          setActiveMapPack(state.adminConfig.mapPack ?? null);
          const cleanName =
            (pilotName ?? state.pilot.name).trim().slice(0, 18) || 'Vance';
          const chosenClass =
            starterClassId ?? state.pilot.activeGearId ?? 'striker';
          const fresh = createFreshCampaignState(
            cleanName,
            chosenClass,
            Math.random,
            state.adminConfig.starterSet,
            state.adminConfig.starterEvent,
            state.adminConfig.vouchers,
            state.adminConfig.crateShop,
            state.adminConfig.nation
          );
          const startSupplyStock = generateSupplyShopStock(
            getMaxGearLevel(fresh.pilot),
            state.adminConfig,
            SUPPLY_TEMPLATES
          );
          const startSupplyStockWp = generateSupplyShopStockWp(
            getMaxGearLevel(fresh.pilot),
            state.adminConfig,
            startSupplyStock.length,
            SUPPLY_TEMPLATES
          );
          const startVoucherStockWp = rollVoucherShopStockWp(state.adminConfig);
          const startValueCardStockCredit = rollValueCardStock(
            'credit',
            state.adminConfig,
            state.adminConfig
          );
          const startValueCardStockWp = rollValueCardStock(
            'wp',
            state.adminConfig,
            state.adminConfig
          );
          const startCardStocks = rollCardShopStocks(
            fresh.pilot.ownedOpeningCards,
            state.adminConfig
          );
          const startCrateStockWp = rollCrateShopStockWp(state.adminConfig);
          const startCrateStockCredit = rollCrateShopStockCredit(state.adminConfig);
          const startBlackMarketOffer = rollBlackMarketMedalOffer(state.adminConfig);
          set({
            ...fresh,
            supplyShopStock: startSupplyStock,
            supplyShopStockWp: startSupplyStockWp,
            voucherShopStockWp: startVoucherStockWp,
            valueCardStockCredit: startValueCardStockCredit,
            valueCardStockWp: startValueCardStockWp,
            cardShopStockWp: startCardStocks.cardShopStockWp,
            cardChestStockWp: startCardStocks.cardChestStockWp,
            crateShopStockWp: startCrateStockWp,
            crateShopStockCredit: startCrateStockCredit,
            blackMarketOffer: startBlackMarketOffer,
            supplyShopRefresh: { used: 0 },
            language: state.language,
            muted: state.muted,
            battleSpeed: state.battleSpeed,
            skipAnimations: state.skipAnimations,
            battleViewMode: state.battleViewMode,
            adminConfig: state.adminConfig,
            hasSaveData: true,
            screen: 'HANGAR',
            activeTab: 'map',
            hubLastTab: { map: 'map' },
            battle: null,
            battleLaunchToast: null,
          });
        } else {
          set({
            screen: 'HANGAR',
            activeTab: 'map',
            hubLastTab: { map: 'map' },
            battleLaunchToast: null,
          });
        }
      },

      continueCampaign: () => {
        soundFx.playConfirm();
        set((state) => ({
          screen: 'HANGAR',
          activeTab: 'map',
          hubLastTab: { ...state.hubLastTab, map: 'map' },
          battleLaunchToast: null,
        }));
      },

      enterCampaignWithLoading: async (action, opts) => {
        const curState = get();
        if (
          curState.worldCatchUp?.active &&
          curState.worldCatchUp.mode === 'full'
        ) {
          return;
        }
        const startedAtMs = Date.now();
        const nowMs = opts?.nowMs ?? startedAtMs;
        const classId =
          action === 'new'
            ? (opts?.starterClassId ?? curState.pilot.activeGearId ?? 'striker')
            : curState.pilot.activeGearId;
        const estimate =
          action === 'continue'
            ? estimateMissedWorldDays(
                curState.pilot.worldClock,
                curState.adminConfig.worldTime,
                nowMs,
                false
              )
            : null;
        const totalDays =
          estimate && estimate.daysToCross > 0 ? estimate.daysToCross : 0;

        if (action === 'continue') {
          soundFx.playConfirm();
        }

        // First paint: show the full-screen loading scene immediately before any catch-up work
        set({
          worldCatchUp: {
            active: true,
            mode: 'full',
            phase: 'running',
            totalDays,
            doneDays: 0,
            remainingDays: totalDays,
            startedAtMs,
            classId,
          },
        });

        const yieldFrame = opts?.yieldFrame ?? waitCatchUpFrame;
        const waitMs = opts?.waitMs ?? waitCatchUpMs;
        const minHoldMs =
          opts?.minHoldBeforeExitMs ?? CATCH_UP_MIN_HOLD_BEFORE_EXIT_MS;
        const exitMs = opts?.exitDurationMs ?? CATCH_UP_EXIT_MS;

        try {
          await yieldFrame();

          if (action === 'new') {
            get().startCampaign(opts?.pilotName, opts?.starterClassId);
            if (get().pilot.worldClock.lastTickAt === null) {
              get().tickWorldClock(nowMs);
            }
          } else {
            await get().runWorldCatchUp({
              nowMs,
              mode: 'full',
              manageOverlay: false,
              yieldFrame,
            });
            const afterOverlay = get().worldCatchUp;
            if (afterOverlay && afterOverlay.mode === 'full') {
              set({
                worldCatchUp: {
                  ...afterOverlay,
                  doneDays: afterOverlay.totalDays,
                  remainingDays: 0,
                },
              });
            }
            set((s) => ({
              screen: 'HANGAR',
              activeTab: 'map',
              hubLastTab: { ...s.hubLastTab, map: 'map' },
              battleLaunchToast: null,
            }));
          }

          const elapsed = Date.now() - startedAtMs;
          const waitBeforeExit = Math.max(0, minHoldMs - elapsed);
          if (waitBeforeExit > 0) {
            await waitMs(waitBeforeExit);
          }

          const exitingOverlay = get().worldCatchUp;
          if (exitingOverlay && exitingOverlay.mode === 'full') {
            set({
              worldCatchUp: {
                ...exitingOverlay,
                phase: 'exiting',
                doneDays: exitingOverlay.totalDays,
                remainingDays: 0,
              },
            });
            await waitMs(exitMs);
          }

          if (get().worldCatchUp?.mode === 'full') {
            set({ worldCatchUp: null });
          }
        } catch (err) {
          console.error('[WorldCatchUp] Campaign loading error:', err);
          activeCatchUpRunId += 1;
          activeCatchUpRunning = false;
          set((s) => ({
            screen: 'HANGAR',
            activeTab: 'map',
            hubLastTab: { ...s.hubLastTab, map: 'map' },
            battleLaunchToast: null,
            worldCatchUp: null,
          }));
        }
      },

      resetCampaign: () => {
        activeCatchUpRunId += 1;
        activeCatchUpRunning = false;
        const state = get();
        soundFx.playClick();
        clearImportBackupRaw();
        setActiveMapPack(null);
        const fresh = createFreshCampaignState('Vance', 'striker');
        const deviceLoopPrefs = readDeviceLoopPrefs();
        const defaultAdmin = createDefaultAdminConfig();
        setRuntimeMaxLevel(defaultAdmin.maxLevel);
        set({
          ...fresh,
          supplyShopStock: fresh.supplyShopStock ?? [],
          supplyShopStockWp: fresh.supplyShopStockWp ?? [],
          voucherShopStockWp: fresh.voucherShopStockWp ?? [],
          valueCardStockCredit: fresh.valueCardStockCredit ?? [],
          valueCardStockWp: fresh.valueCardStockWp ?? [],
          cardShopStockWp: fresh.cardShopStockWp ?? [],
          cardChestStockWp: fresh.cardChestStockWp ?? [],
          crateShopStockWp: fresh.crateShopStockWp ?? [],
          crateShopStockCredit: fresh.crateShopStockCredit ?? [],
          blackMarketOffer: fresh.blackMarketOffer ?? null,
          supplyShopRefresh: fresh.supplyShopRefresh ?? { used: 0 },
          language: state.language,
          muted: state.muted,
          battleSpeed: state.battleSpeed,
          skipAnimations: state.skipAnimations,
          battleViewMode: state.battleViewMode,
          adminConfig: defaultAdmin,
          hasSaveData: false,
          battle: null,
          screen: 'TITLE',
          activeTab: 'map',
          hubLastTab: { map: 'map' },
          shopSubTab: 'buy',
          autoRepeatSession: null,
          autoRepeatToast: null,
          battleLaunchToast: null,
          autoRepeatDefeatRule: deviceLoopPrefs.defeatRule,
          autoRepeatDefeatStreakLimit: deviceLoopPrefs.defeatStreakLimit,
          autoRepeatStopOnDefeat:
            deviceLoopPrefs.defeatRule === 'stop_immediately',
          quickSellUndo: null,
          autoEquipUndo: null,
          hasImportBackup: false,
          pendingMonthTicks: 0,
          pendingDays: 0,
          lastMonthTicks: null,
          worldCatchUp: null,
        });
      },

      setPilotName: (name) => {
        const clean = name.slice(0, 18);
        set((state) => {
          const leadName = clean.trim() || 'Vance';
          const updatedFormation = state.pilot.squadFormation?.map((u) =>
            u.isPlayer || u.id === 'ally_player' ? { ...u, name: leadName } : u
          );
          return {
            pilot: {
              ...state.pilot,
              name: clean,
              ...(updatedFormation ? { squadFormation: updatedFormation } : {}),
            },
            hasSaveData: true,
          };
        });
      },

      selectActiveGear: (classId) => {
        const state = get();
        const targetGear = state.pilot.gears[classId];
        if (!targetGear || !targetGear.owned) return;
        soundFx.playClick();
        const baseFormation =
          state.pilot.squadFormation && state.pilot.squadFormation.length > 0
            ? state.pilot.squadFormation.map((u) =>
                u.isPlayer || u.id === 'ally_player' ? { ...u, classId } : u
              )
            : createDefaultSquadFormation(
                state.pilot.name,
                classId,
                state.adminConfig.formation
              );
        const nextFormation = state.pilot.formationCustomized
          ? enforceFormationCapacities(baseFormation, state.adminConfig.formation)
          : autoPlaceFormation(baseFormation, state.adminConfig.formation);
        set({
          pilot: {
            ...state.pilot,
            activeGearId: classId,
            squadFormation: nextFormation,
          },
          hasSaveData: true,
        });
      },

      buyGear: (classId) => {
        const state = get();
        const targetGear = state.pilot.gears[classId];
        if (!targetGear || targetGear.owned) {
          return { ok: false, cost: 0 };
        }
        const ownedCount = MECH_CLASS_LIST.filter(
          (c) => state.pilot.gears[c.id].owned
        ).length;
        const cost = getGarageUnlockCost(ownedCount);
        if (state.pilot.credits < cost) {
          return { ok: false, cost };
        }

        soundFx.playVictory();
        const baseFormation =
          state.pilot.squadFormation && state.pilot.squadFormation.length > 0
            ? state.pilot.squadFormation.map((u) =>
                u.isPlayer || u.id === 'ally_player' ? { ...u, classId } : u
              )
            : createDefaultSquadFormation(
                state.pilot.name,
                classId,
                state.adminConfig.formation
              );
        const nextFormation = state.pilot.formationCustomized
          ? enforceFormationCapacities(baseFormation, state.adminConfig.formation)
          : autoPlaceFormation(baseFormation, state.adminConfig.formation);

        const unlockedPilot: PilotAccount = applyPurchaseTax(
          {
            ...state.pilot,
            credits: state.pilot.credits - cost,
            activeGearId: classId,
            squadFormation: nextFormation,
            gears: {
              ...state.pilot.gears,
              [classId]: {
                ...targetGear,
                owned: true,
              },
            },
          },
          cost,
          'commander_shop',
          state.adminConfig
        ).pilot;
        const withStarter = grantStarterSetToGear(
          unlockedPilot,
          classId,
          state.adminConfig.starterSet
        ).pilot;
        const withStarterEvent = grantStarterEventPack(
          withStarter,
          state.adminConfig.starterEvent,
          classId,
          { voucherCfgOrAdmin: state.adminConfig }
        ).pilot;
        const unlockGift = applyRookieBoostUnlockGift(
          withStarterEvent,
          state.adminConfig,
          undefined,
          classId
        );

        set({
          pilot: unlockGift.pilot,
          hasSaveData: true,
          ...(unlockGift.pushBanner
            ? {
                systemToastQueue: appendSystemBanner(
                  state.systemToastQueue,
                  ROOKIE_BOOST_BANNER_MSG
                ),
              }
            : {}),
        });
        return { ok: true, cost };
      },

      moveSquadUnitRow: (unitId, targetRow, swapWithUnitId) => {
        const state = get();
        const formationCfg = sanitizeFormationConfig(state.adminConfig.formation);
        const currentFormation =
          state.pilot.squadFormation && state.pilot.squadFormation.length > 0
            ? state.pilot.squadFormation
            : createDefaultSquadFormation(
                state.pilot.name,
                state.pilot.activeGearId,
                formationCfg
              );
        const result = moveUnitToRow(
          currentFormation,
          unitId,
          targetRow,
          formationCfg,
          { swapIfFull: true, swapWithUnitId }
        );
        if (result.ok) {
          soundFx.playClick();
          set({
            pilot: {
              ...state.pilot,
              squadFormation: result.units,
              formationCustomized: true,
            },
            hasSaveData: true,
          });
        }
        return {
          ok: result.ok,
          reason: result.reason,
          currentCount: result.currentCount,
          capacity: result.capacity,
          swappedWithUnitId: result.swappedWithUnitId,
        };
      },

      autoArrangeSquadFormation: () => {
        const state = get();
        const formationCfg = sanitizeFormationConfig(state.adminConfig.formation);
        const currentFormation =
          state.pilot.squadFormation && state.pilot.squadFormation.length > 0
            ? state.pilot.squadFormation
            : createDefaultSquadFormation(
                state.pilot.name,
                state.pilot.activeGearId,
                formationCfg
              );
        const arranged = autoPlaceFormation(currentFormation, formationCfg);
        soundFx.playClick();
        set({
          pilot: {
            ...state.pilot,
            squadFormation: arranged,
            formationCustomized: false,
          },
          hasSaveData: true,
        });
      },

      commitStatAllocations: (pending) => {
        const state = get();
        const activeId = state.pilot.activeGearId;
        const activeGear = state.pilot.gears[activeId];
        const nextGear = allocateGearStats(activeGear, pending);
        if (nextGear === activeGear) return;

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [activeId]: nextGear,
            },
          },
          hasSaveData: true,
        });
      },

      resetStatAllocations: () => {
        const state = get();
        const activeId = state.pilot.activeGearId;
        const activeGear = state.pilot.gears[activeId];
        const nextGear = resetGearStatAllocations(activeGear);

        soundFx.playClick();
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [activeId]: nextGear,
            },
          },
          hasSaveData: true,
        });
      },

      // ---- GEAR SKILL SYSTEM ACTIONS ----
      learnOrUpgradeSkill: (skillId) => {
        const state = get();
        const res = learnOrUpgradeSkillOnGear(
          state.pilot,
          state.pilot.activeGearId,
          skillId,
          state.adminConfig
        );
        if (res.validation.ok) {
          soundFx.playVictory();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { validation: res.validation, newLevel: res.newLevel };
      },

      equipSkillToBar: (skillId) => {
        const state = get();
        const res = equipSkillToGearBar(
          state.pilot,
          state.pilot.activeGearId,
          skillId,
          state.adminConfig
        );
        if (res.validation.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res.validation;
      },

      unequipSkillFromBar: (skillId) => {
        const state = get();
        const nextPilot = unequipSkillFromGearBar(
          state.pilot,
          state.pilot.activeGearId,
          skillId
        );
        if (nextPilot === state.pilot) return;
        soundFx.playClick();
        set({ pilot: nextPilot, hasSaveData: true });
      },

      equipPassiveSkill: (skillId) => {
        const state = get();
        const res = equipPassiveToGear(
          state.pilot,
          state.pilot.activeGearId,
          skillId,
          state.adminConfig
        );
        if (res.validation.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res.validation;
      },

      unequipPassiveSkill: (skillId) => {
        const state = get();
        const nextPilot = unequipPassiveFromGear(
          state.pilot,
          state.pilot.activeGearId,
          skillId
        );
        if (nextPilot === state.pilot) return;
        soundFx.playClick();
        set({ pilot: nextPilot, hasSaveData: true });
      },

      buyOpeningCardAction: (cardId) => {
        const state = get();
        const res = buyOpeningCard(state.pilot, cardId, state.adminConfig);
        if (res.ok) {
          soundFx.playVictory();
          set({
            pilot: res.pilot,
            cardShopStockWp: (state.cardShopStockWp ?? []).filter(
              (id) => id !== cardId
            ),
            cardChestStockWp: sanitizeCardChestStock(
              state.cardChestStockWp,
              res.pilot.ownedOpeningCards,
              state.adminConfig
            ),
            hasSaveData: true,
          });
        }
        return { ok: res.ok, reason: res.reason, cost: res.cost };
      },

      // ---- AUTO BATTLE & PER-GEAR TACTICS ACTIONS ----
      setAutoBattleEnabled: (enabled) => {
        soundFx.playClick();
        set((state) => ({
          autoBattleEnabled: enabled,
          battle: state.battle
            ? {
                ...state.battle,
                autoStopNotice: enabled ? null : state.battle.autoStopNotice,
              }
            : null,
        }));
      },

      toggleAutoBattle: () => {
        const next = !get().autoBattleEnabled;
        get().setAutoBattleEnabled(next);
      },

      setTacticsModalOpen: (tacticsModalOpen) => {
        soundFx.playClick();
        set({ tacticsModalOpen });
      },

      setActiveGearTactics: (tactics) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        const clean = sanitizeGearTactics(gear.classId, tactics);
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [id]: {
                ...gear,
                tactics: clean,
              },
            },
          },
          hasSaveData: true,
        });
      },

      applySimpleTactics: (patch) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        const unlockedActive = getUnlockedActiveSlots(
          gear.level,
          state.adminConfig?.activeSlots
        );
        const currentSimple =
          gear.tactics.simple ??
          createDefaultSimpleTactics(
            gear.classId,
            gear.equippedSkillBar,
            unlockedActive
          );
        const nextSimple: SimpleTacticsConfig = {
          ...currentSimple,
          ...patch,
        };
        const generated = generateTacticsFromSimple(
          gear.classId,
          nextSimple,
          gear.equippedSkillBar,
          gear.tactics.safety,
          unlockedActive
        );
        soundFx.playClick();
        get().setActiveGearTactics(generated);
      },

      applySimpleTacticsPreset: (presetId) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        const unlockedActive = getUnlockedActiveSlots(
          gear.level,
          state.adminConfig?.activeSlots
        );
        const presetSimple = createSimplePresetConfig(
          presetId,
          gear.classId,
          gear.equippedSkillBar,
          unlockedActive
        );
        const generated = generateTacticsFromSimple(
          gear.classId,
          presetSimple,
          gear.equippedSkillBar,
          gear.tactics.safety,
          unlockedActive
        );
        soundFx.playConfirm();
        get().setActiveGearTactics(generated);
      },

      resetTacticsToSimple: () => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        const unlockedActive = getUnlockedActiveSlots(
          gear.level,
          state.adminConfig?.activeSlots
        );
        const baseSimple =
          gear.tactics.simple ??
          createDefaultSimpleTactics(
            gear.classId,
            gear.equippedSkillBar,
            unlockedActive
          );
        const generated = generateTacticsFromSimple(
          gear.classId,
          baseSimple,
          gear.equippedSkillBar,
          gear.tactics.safety,
          unlockedActive
        );
        soundFx.playConfirm();
        get().setActiveGearTactics(generated);
      },

      loadTacticsPreset: (presetId) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        const unlockedActive = getUnlockedActiveSlots(
          gear.level,
          state.adminConfig?.activeSlots
        );
        soundFx.playConfirm();
        const preset = createPresetTactics(
          gear.classId,
          presetId,
          gear.equippedSkillBar,
          state.adminConfig,
          gear.level
        );
        get().setActiveGearTactics({
          ...preset,
          mode: 'custom',
          simple:
            gear.tactics.simple ??
            createDefaultSimpleTactics(
              gear.classId,
              gear.equippedSkillBar,
              unlockedActive
            ),
        });
      },

      addTacticsRule: () => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        if (gear.tactics.rules.length >= BALANCE_CONFIG.maxTacticsRules) return;
        soundFx.playClick();
        get().setActiveGearTactics({
          ...gear.tactics,
          mode: 'custom',
          rules: [...gear.tactics.rules, createBlankTacticsRule()],
        });
      },

      updateTacticsRule: (ruleId, patch) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        const nextRules = gear.tactics.rules.map((r) =>
          r.id === ruleId ? { ...r, ...patch } : r
        );
        get().setActiveGearTactics({
          ...gear.tactics,
          mode: 'custom',
          rules: nextRules,
        });
      },

      deleteTacticsRule: (ruleId) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        soundFx.playClick();
        get().setActiveGearTactics({
          ...gear.tactics,
          mode: 'custom',
          rules: gear.tactics.rules.filter((r) => r.id !== ruleId),
        });
      },

      reorderTacticsRules: (fromIndex, toIndex) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        const rules = [...gear.tactics.rules];
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= rules.length ||
          toIndex >= rules.length ||
          fromIndex === toIndex
        ) {
          return;
        }
        const [moved] = rules.splice(fromIndex, 1);
        rules.splice(toIndex, 0, moved);
        soundFx.playClick();
        get().setActiveGearTactics({
          ...gear.tactics,
          mode: 'custom',
          rules,
        });
      },

      updateTacticsSafety: (patch) => {
        const state = get();
        const id = state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        get().setActiveGearTactics({
          ...gear.tactics,
          safety: {
            ...gear.tactics.safety,
            ...patch,
          },
        });
      },

      setAutoRepeatLimit: (autoRepeatLimit) => {
        soundFx.playClick();
        set({ autoRepeatLimit });
      },

      setAutoRepeatDefeatRule: (autoRepeatDefeatRule) => {
        soundFx.playClick();
        const limit = clampDefeatStreakLimit(get().autoRepeatDefeatStreakLimit);
        writeDeviceLoopPrefs({
          defeatRule: autoRepeatDefeatRule,
          defeatStreakLimit: limit,
        });
        set({
          autoRepeatDefeatRule,
          autoRepeatStopOnDefeat: autoRepeatDefeatRule === 'stop_immediately',
        });
      },

      setAutoRepeatDefeatStreakLimit: (rawLimit) => {
        const clamped = clampDefeatStreakLimit(rawLimit);
        const defeatRule = get().autoRepeatDefeatRule;
        writeDeviceLoopPrefs({
          defeatRule,
          defeatStreakLimit: clamped,
        });
        set({ autoRepeatDefeatStreakLimit: clamped });
      },

      setAutoRepeatStopOnDefeat: (autoRepeatStopOnDefeat) => {
        soundFx.playClick();
        const nextRule: AutoRepeatDefeatRule = autoRepeatStopOnDefeat
          ? 'stop_immediately'
          : 'stop_after_n';
        const limit = clampDefeatStreakLimit(get().autoRepeatDefeatStreakLimit);
        writeDeviceLoopPrefs({
          defeatRule: nextRule,
          defeatStreakLimit: limit,
        });
        set({
          autoRepeatDefeatRule: nextRule,
          autoRepeatStopOnDefeat,
        });
      },

      startAutoRepeat: (limit, sectorId, opts) => {
        const state = get();
        const chosenSector =
          sectorId ?? state.battle?.sectorId ?? state.selectedSectorId;
        const rawChosenLimit = limit ?? state.autoRepeatLimit;
        const targetFaction = getBaseState(state.pilot, chosenSector).faction;
        const chosenLimit: AutoRepeatLimit =
          rawChosenLimit === 'until_capture' && targetFaction === 'allied'
            ? 20
            : rawChosenLimit;
        const streakLimit = clampDefeatStreakLimit(
          state.autoRepeatDefeatStreakLimit
        );

        const ongoingBattle =
          state.battle && !state.battle.summary ? state.battle : null;
        const autoBattleOptions =
          opts?.kind === undefined && !ongoingBattle
            ? getBattleOptions(state.pilot, chosenSector, state.adminConfig)
            : null;
        const pickedDefaultKind = autoBattleOptions
          ? pickDefaultBattle(autoBattleOptions)
          : null;
        const pickedDefaultOpt =
          autoBattleOptions && pickedDefaultKind
            ? autoBattleOptions.find(
                (opt) => opt.kind === pickedDefaultKind && opt.allowed
              ) ?? null
            : null;
        const resolvedKind: BattleKind | undefined =
          opts?.kind ?? ongoingBattle?.kind ?? pickedDefaultKind ?? undefined;
        const resolvedSourceId =
          opts?.sourceId !== undefined
            ? opts.sourceId
            : ongoingBattle
            ? ongoingBattle.sourceId ?? null
            : pickedDefaultOpt?.sourceId ?? null;

        const boxCap = getBoxCapacity(state.adminConfig);
        if (state.pilot.inventory.length >= boxCap) {
          set({
            autoRepeatLimit: chosenLimit,
            autoRepeatToast: null,
            autoRepeatSession: {
              active: false,
              limit: chosenLimit,
              sectorId: chosenSector,
              kind: resolvedKind,
              sourceId: resolvedSourceId,
              completedRuns: 0,
              wins: 0,
              consecutiveDefeats: 0,
              defeatStreakLimit: streakLimit,
              totalExp: 0,
              totalCredits: 0,
              totalWarPoints: 0,
              totalDrops: [],
              stopReason: 'inventory_full',
            },
          });
          return;
        }

        const isNextBattleIdle = !state.battle || Boolean(state.battle.summary);
        if (isNextBattleIdle) {
          const checkKind: BattleKind = resolvedKind ?? 'assault';
          const validation =
            resolvedKind !== undefined
              ? validateBattleLaunch(
                  state.pilot,
                  chosenSector,
                  checkKind,
                  resolvedSourceId,
                  state.adminConfig
                )
              : null;
          if (!validation || !validation.allowed) {
            const optsList = getBattleOptions(
              state.pilot,
              chosenSector,
              state.adminConfig
            );
            const reasonKey: BattleOptionReasonKey =
              validation?.reasonKey ??
              optsList.find((opt) => !opt.allowed && opt.reasonKey)
                ?.reasonKey ??
              'map.reason.notFrontline';
            const stopReason: AutoStopReason =
              (checkKind === 'mission' || checkKind === 'event') &&
              reasonKey === 'map.reason.sourceInactive'
                ? 'source_inactive'
                : 'node_not_contested';
            set({
              autoRepeatLimit: chosenLimit,
              autoRepeatToast: null,
              battleLaunchToast: {
                id: `launch_toast_${Date.now()}`,
                reasonKey,
                sectorId: chosenSector,
              },
              autoRepeatSession: {
                active: false,
                limit: chosenLimit,
                sectorId: chosenSector,
                kind: resolvedKind,
                sourceId: resolvedSourceId,
                completedRuns: 0,
                wins: 0,
                consecutiveDefeats: 0,
                defeatStreakLimit: streakLimit,
                totalExp: 0,
                totalCredits: 0,
                totalWarPoints: 0,
                totalDrops: [],
                stopReason,
              },
            });
            return;
          }
        }

        const sessionMuster =
          resolvedKind === 'assault' &&
          opts?.muster &&
          opts.muster.targetSectorId === chosenSector
            ? opts.muster
            : undefined;
        const sessionEscortCount =
          typeof opts?.escortCount === 'number' &&
          Number.isFinite(opts.escortCount)
            ? Math.max(0, Math.floor(opts.escortCount))
            : undefined;
        const sessionCmdrPick =
          typeof opts?.cmdrPick === 'number' &&
          Number.isFinite(opts.cmdrPick)
            ? Math.max(0, Math.floor(opts.cmdrPick))
            : undefined;
        soundFx.playConfirm();
        set({
          autoRepeatLimit: chosenLimit,
          autoBattleEnabled: true,
          autoRepeatToast: null,
          autoRepeatSession: {
            active: true,
            limit: chosenLimit,
            sectorId: chosenSector,
            kind: resolvedKind,
            sourceId: resolvedSourceId,
            ...(sessionMuster ? { muster: sessionMuster } : {}),
            ...(sessionEscortCount !== undefined
              ? { escortCount: sessionEscortCount }
              : {}),
            ...(sessionCmdrPick !== undefined
              ? { cmdrPick: sessionCmdrPick }
              : {}),
            completedRuns: 0,
            wins: 0,
            consecutiveDefeats: 0,
            defeatStreakLimit: streakLimit,
            totalExp: 0,
            totalCredits: 0,
            totalWarPoints: 0,
            totalDrops: [],
            stopReason: null,
          },
        });

        // If not currently in an ongoing battle, start immediately
        if (!state.battle || state.battle.summary) {
          get().startBattle(chosenSector, {
            kind: resolvedKind,
            sourceId: resolvedSourceId,
            ...(sessionMuster ? { muster: sessionMuster } : {}),
            ...(sessionEscortCount !== undefined
              ? { escortCount: sessionEscortCount }
              : {}),
            ...(sessionCmdrPick !== undefined
              ? { cmdrPick: sessionCmdrPick }
              : {}),
          });
        } else if (state.battle.prestage?.active) {
          get().confirmPrestage();
        }
      },

      stopAutoRepeat: (reason = 'manual_stop') => {
        const state = get();
        if (!state.autoRepeatSession) return;
        soundFx.playClick();
        const finalReason = state.autoRepeatSession.stopReason ?? reason;
        const streakLimit = clampDefeatStreakLimit(
          state.autoRepeatSession.defeatStreakLimit ??
            state.autoRepeatDefeatStreakLimit
        );
        set({
          autoRepeatSession: {
            ...state.autoRepeatSession,
            active: false,
            stopReason: finalReason,
          },
          battle: state.battle
            ? {
                ...state.battle,
                log: [
                  ...state.battle.log,
                  {
                    id: `log_repeat_stop_${Date.now()}_${state.battle.turnCounter}`,
                    round: state.battle.round,
                    actorName: 'SYSTEM',
                    tag: 'SYSTEM' as const,
                    templateKey: 'log.autoRepeatStopped' as const,
                    params: {
                      reason: finalReason,
                      streak: streakLimit,
                    },
                  },
                ],
              }
            : null,
        });
      },

      clearAutoRepeatSummary: () => {
        soundFx.playClick();
        set({ autoRepeatSession: null, autoRepeatToast: null });
      },

      clearAutoRepeatToast: () => set({ autoRepeatToast: null }),

      clearBattleLaunchToast: () => set({ battleLaunchToast: null }),

      selectSector: (sectorId) => {
        const state = get();
        if (!isVisible(state.pilot, sectorId)) return;
        soundFx.playClick();
        set({ selectedSectorId: sectorId, hasSaveData: true });
      },

      requestMapFocus: (sectorId) => {
        const state = get();
        if (!isVisible(state.pilot, sectorId)) return;
        set({
          mapFocusRequest: {
            sectorId,
            nonce: (state.mapFocusRequest?.nonce ?? 0) + 1,
          },
        });
      },

      clearMapFocusRequest: () => set({ mapFocusRequest: null }),

      repairBase: (sectorId) => {
        const state = get();
        const res = startBaseRepair(state.pilot, sectorId);
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      recruitGarrison: (sectorId, payer) => {
        const state = get();
        const res = recruitBaseGarrison(
          state.pilot,
          sectorId,
          payer,
          state.adminConfig.baseLife,
          state.adminConfig.nationBuffs,
          state.adminConfig.travel
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return { ok: true, cost: res.cost };
        }
        return { ok: false, reason: res.reason };
      },

      hireSupport: (sectorId, payer) => {
        const state = get();
        const res = hireBaseSupport(
          state.pilot,
          sectorId,
          payer,
          state.adminConfig.baseLife,
          state.adminConfig.nationBuffs
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return { ok: true, cost: res.cost };
        }
        return { ok: false, reason: res.reason };
      },

      hireNationalGear: (amount) => {
        const state = get();
        const res = applyHireNationalGear(
          state.pilot,
          'ally',
          amount,
          state.adminConfig,
          { source: 'commander' }
        );
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return {
            ok: true,
            hired: res.hired,
            cost: res.cost,
            unitPrice: res.unitPrice,
          };
        }
        return {
          ok: false,
          reason: res.reason,
          cost: res.cost,
          unitPrice: res.unitPrice,
        };
      },

      buyBaseSupply: (sectorId, payer, amount10s) => {
        const state = get();
        const res = applyBuyBaseSupply(
          state.pilot,
          sectorId,
          payer,
          amount10s,
          state.adminConfig.baseLife,
          state.adminConfig.nationBuffs
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return { ok: true, cost: res.cost };
        }
        return { ok: false, reason: res.reason };
      },

      setBaseAutoRefill: (sectorId, autoRefill) => {
        const state = get();
        const baseState = state.pilot.baseStates?.[sectorId];
        if (!baseState || baseState.faction !== 'allied' || !baseState.life) {
          return;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: {
                ...baseState,
                life: {
                  ...baseState.life,
                  autoRefill,
                },
              },
            },
          },
          hasSaveData: true,
        });
      },

      setBaseManagerAuto: (sectorId, partial) => {
        const state = get();
        const baseState = state.pilot.baseStates?.[sectorId];
        if (!baseState || baseState.faction !== 'allied' || !baseState.life) {
          return;
        }
        const prevFc = baseState.forceCommit ?? {};
        const nextRawFc = { ...prevFc };
        if (partial === null) {
          delete nextRawFc.managerAuto;
          delete nextRawFc.fillPct;
        } else {
          nextRawFc.managerAuto = {
            ...(prevFc.managerAuto ?? {}),
            ...partial,
          };
        }
        const cleaned = sanitizeBaseForceCommit(nextRawFc);
        const nextBaseState = { ...baseState };
        if (cleaned) {
          nextBaseState.forceCommit = cleaned;
        } else {
          delete nextBaseState.forceCommit;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: nextBaseState,
            },
          },
          hasSaveData: true,
        });
      },

      setBaseFillOrder: (sectorId, order) => {
        const state = get();
        const baseState = state.pilot.baseStates?.[sectorId];
        if (!baseState || baseState.faction !== 'allied' || !baseState.life) {
          return;
        }
        const prevFc = baseState.forceCommit ?? {};
        const nextRawFc = { ...prevFc };
        if (order === null) {
          delete nextRawFc.fillOrder;
          delete nextRawFc.fillPct;
        } else {
          nextRawFc.fillOrder = [...order];
        }
        const cleaned = sanitizeBaseForceCommit(nextRawFc);
        const nextBaseState = { ...baseState };
        if (cleaned) {
          nextBaseState.forceCommit = cleaned;
        } else {
          delete nextBaseState.forceCommit;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: nextBaseState,
            },
          },
          hasSaveData: true,
        });
      },

      setBaseFillPct: (sectorId, rowId, pct) => {
        const state = get();
        const baseState = state.pilot.baseStates?.[sectorId];
        if (!baseState || baseState.faction !== 'allied' || !baseState.life) {
          return;
        }
        const clamped = Number.isFinite(pct)
          ? Math.max(0, Math.min(100, Math.round(pct)))
          : 100;
        const prevFc = baseState.forceCommit ?? {};
        const nextFillPct = { ...(prevFc.fillPct ?? {}) };
        if (clamped === 100) {
          delete nextFillPct[rowId];
        } else {
          nextFillPct[rowId] = clamped;
        }
        const nextRawFc = { ...prevFc };
        if (Object.keys(nextFillPct).length > 0) {
          nextRawFc.fillPct = nextFillPct;
        } else {
          delete nextRawFc.fillPct;
        }
        const cleaned = sanitizeBaseForceCommit(nextRawFc);
        const nextBaseState = { ...baseState };
        if (cleaned) {
          nextBaseState.forceCommit = cleaned;
        } else {
          delete nextBaseState.forceCommit;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: nextBaseState,
            },
          },
          hasSaveData: true,
        });
      },

      setBaseForceCommitRows: (sectorId, rows) => {
        const state = get();
        const baseState = state.pilot.baseStates?.[sectorId];
        if (!baseState || baseState.faction !== 'allied' || !baseState.life) {
          return;
        }
        const prevFc = baseState.forceCommit ?? {};
        const nextRawFc = { ...prevFc };
        if (rows === null) {
          delete nextRawFc.rows;
          delete nextRawFc.setBy;
          delete nextRawFc.managerShiftActive;
        } else {
          nextRawFc.rows = rows;
          nextRawFc.setBy = 'commander';
          delete nextRawFc.managerShiftActive;
        }
        const cleaned = sanitizeBaseForceCommit(nextRawFc);
        const nextBaseState = { ...baseState };
        if (cleaned) {
          nextBaseState.forceCommit = cleaned;
        } else {
          delete nextBaseState.forceCommit;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: nextBaseState,
            },
          },
          hasSaveData: true,
        });
      },

      setBaseCivilForceCommitRow: (sectorId, row) => {
        const state = get();
        const baseState = state.pilot.baseStates?.[sectorId];
        if (!baseState || baseState.faction !== 'allied' || !baseState.life) {
          return;
        }
        const nextPilot = setBaseCivilForceCommitRowEngine(
          state.pilot,
          sectorId,
          row,
          'commander'
        );
        set({ pilot: nextPilot, hasSaveData: true });
      },

      postCivilOpening: (sectorId, needCount, wageMonth) => {
        const state = get();
        const day = Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0));
        const res = postCivilOpeningEngine(
          state.pilot,
          sectorId,
          needCount,
          wageMonth,
          day,
          { postedBy: 'commander' },
          state.adminConfig
        );
        if (res.ok) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok, reason: res.reason };
      },

      raiseCivilOpeningWage: (openingId, newWageMonth) => {
        const state = get();
        const res = raiseCivilOpeningWageEngine(
          state.pilot,
          openingId,
          newWageMonth
        );
        if (res.ok) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok };
      },

      cancelCivilOpening: (openingId) => {
        const state = get();
        const res = cancelCivilOpeningEngine(state.pilot, openingId);
        if (res.ok) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok };
      },

      moveCivilForce: (fromSectorId, toSectorId, count) => {
        const state = get();
        const day = Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0));
        const res = moveCivilForceEngine(
          state.pilot,
          fromSectorId,
          toSectorId,
          count,
          day,
          state.adminConfig
        );
        if (res.ok) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok };
      },

      setBaseCivilWage: (sectorId, wageMode, manualWage) => {
        const state = get();
        const nextPilot = setBaseCivilWageEngine(
          state.pilot,
          sectorId,
          wageMode,
          manualWage
        );
        set({ pilot: nextPilot, hasSaveData: true });
      },

      setBaseCivilAutoRecruit: (sectorId, autoRecruit) => {
        const state = get();
        const nextPilot = setBaseCivilAutoRecruitEngine(
          state.pilot,
          sectorId,
          autoRecruit
        );
        set({ pilot: nextPilot, hasSaveData: true });
      },

      transferCommanderToNation: (amount) => {
        const state = get();
        const res = transferCommanderCreditsToNation(
          state.pilot,
          amount,
          state.adminConfig.baseLife,
          state.adminConfig.nation
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return { ok: true, cost: res.cost };
        }
        return { ok: false, reason: res.reason };
      },

      adminGrantFactionFunds: (faction, cr, wp) => {
        const state = get();
        const addCr =
          typeof cr === 'number' && Number.isFinite(cr) && cr > 0
            ? Math.min(999_999_999, Math.floor(cr))
            : 0;
        const addWp =
          typeof wp === 'number' && Number.isFinite(wp) && wp > 0
            ? Math.min(999_999_999, Math.floor(wp))
            : 0;
        if (addCr <= 0 && addWp <= 0) {
          return { ok: false, reason: 'invalid_amount' };
        }

        if (faction === 'enemy') {
          const curEnemy = state.pilot.enemyFaction;
          if (!curEnemy) {
            return { ok: false, reason: 'no_enemy_state' };
          }
          const nextEnemy = {
            ...curEnemy,
            fundCr: Math.max(0, Math.round((curEnemy.fundCr ?? 0) + addCr)),
            fundWp: Math.max(0, Math.round((curEnemy.fundWp ?? 0) + addWp)),
          };
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              enemyFaction: nextEnemy,
            },
            hasSaveData: true,
          });
          return { ok: true };
        }

        const nationCfg = sanitizeNationConfig(state.adminConfig.nation);
        const day = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const entries: NationLedgerEntry[] = [];
        if (addCr > 0) {
          entries.push({ day, kind: 'admin_grant', amount: addCr });
        }
        if (addWp > 0) {
          entries.push({
            day,
            kind: 'admin_grant',
            amount: addWp,
            currency: 'wp',
          });
        }
        const nextLedger = appendNationLedger(
          state.pilot.nationLedger,
          entries,
          nationCfg.ledgerSize
        );
        const nextNationFund = Math.max(
          0,
          Math.round((state.pilot.nationFund ?? 0) + addCr)
        );
        const nextNationWp = Math.max(
          0,
          Math.round((state.pilot.nationWp ?? 0) + addWp)
        );
        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            nationFund: nextNationFund,
            nationWp: nextNationWp,
            nationLedger: nextLedger,
          },
          hasSaveData: true,
        });
        return { ok: true };
      },

      startBuild: (sectorId, buildingId, payer = 'base', opts) => {
        const state = get();
        const res = startBaseBuild(
          state.pilot,
          sectorId,
          buildingId,
          payer,
          state.adminConfig.baseLife,
          undefined,
          {
            nationBuffsCfg: state.adminConfig.nationBuffs,
            ...(opts?.useCommanderWp ? { useCommanderWp: true } : {}),
          }
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return {
            ok: true,
            cost: res.cost,
            nmCost: res.nmCost,
            wpCost: res.wpCost,
            days: res.days,
            payer: res.payer,
          };
        }
        return {
          ok: false,
          reason: res.reason,
          ...(res.requiredMk !== undefined
            ? { requiredMk: res.requiredMk }
            : {}),
          ...(res.wpShortfall !== undefined
            ? { wpShortfall: res.wpShortfall }
            : {}),
          ...(res.cost !== undefined ? { cost: res.cost } : {}),
          ...(res.nmCost !== undefined ? { nmCost: res.nmCost } : {}),
          ...(res.wpCost !== undefined ? { wpCost: res.wpCost } : {}),
          ...(res.days !== undefined ? { days: res.days } : {}),
        };
      },

      applyCapitalScaleToCurrentWorld: () => {
        const state = get();
        const cfg = sanitizeBaseLifeConfig(state.adminConfig.baseLife);
        const basePilot = initBaseLife(
          state.pilot,
          cfg,
          undefined,
          undefined,
          undefined,
          state.adminConfig.nation,
          state.adminConfig.forceCommit,
          state.adminConfig.baseTypes
        );
        const mkFloor = getCapitalMkFloor(cfg);
        const floorTier = Math.max(
          1,
          Math.min(5, Math.max(1, cfg.tiers.length), mkFloor + 1)
        );
        const nextBaseStates: Record<string, BaseRuntimeState> = {
          ...basePilot.baseStates,
        };
        let count = 0;

        for (const node of getMapNodes()) {
          if (node.baseType !== 'capital') continue;
          const st = nextBaseStates[node.id];
          const life = st?.life;
          if (!st || !life) continue;
          const candidateLife: BaseLifeState = {
            ...life,
            capitalScaled: true,
            mkFloor,
            tier: Math.max(life.tier, floorTier),
          };
          const newCap = getBaseEffectivePopCap(
            candidateLife,
            node.baseType,
            cfg,
            100
          );
          const minPop = Math.round(
            newCap * (cfg.population.startPopPct / 100)
          );
          const nextPop = life.pop < minPop ? minPop : life.pop;
          nextBaseStates[node.id] = {
            ...st,
            life: {
              ...candidateLife,
              pop: nextPop,
            },
          };
          count += 1;
        }

        if (count > 0) {
          set({
            pilot: {
              ...basePilot,
              baseStates: nextBaseStates,
            },
            hasSaveData: true,
          });
        }
        return count;
      },

      cancelBuild: (sectorId, buildingId) => {
        const state = get();
        const res = cancelBaseBuild(
          state.pilot,
          sectorId,
          buildingId,
          state.adminConfig.baseLife
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return {
            ok: true,
            refund: res.refund,
            payer: res.payer,
          };
        }
        return { ok: false, reason: res.reason };
      },

      setBaseAutoBuild: (sectorId, on) => {
        const state = get();
        const st = state.pilot.baseStates?.[sectorId];
        if (!st || st.faction !== 'allied' || !st.life) return;
        const lifeCfg = sanitizeBaseLifeConfig(state.adminConfig.baseLife);
        const policyCfg = sanitizeAutoBuildPolicyConfig(
          lifeCfg.autoBuild?.policy
        );
        const day = Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0));
        const daysPerMonth = Math.max(
          1,
          Math.floor(state.adminConfig.worldTime?.daysPerMonth ?? 30)
        );
        const nextGov = { ...(st.life.gov ?? {}) };
        delete nextGov.autoBuild;
        if (on) {
          delete nextGov.manual;
          nextGov.policyChangedBy = 'government';
          delete nextGov.policyChangedReason;
        } else {
          const nextMonthStart =
            Math.ceil((day + 1) / daysPerMonth) * daysPerMonth;
          nextGov.manual = {
            autoBuildOff: true,
            untilDay: nextMonthStart,
          };
          nextGov.policyChangedBy = 'commander';
          delete nextGov.policyChangedReason;
        }
        const nextLife: BaseLifeState = { ...st.life };
        if (Object.keys(nextGov).length > 0) {
          nextLife.gov = nextGov;
        } else {
          delete nextLife.gov;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: {
                ...st,
                life: nextLife,
              },
            },
          },
          hasSaveData: true,
        });
      },
      setBasePolicy: (sectorId, policy) => {
        const state = get();
        const st = state.pilot.baseStates?.[sectorId];
        if (!st || st.faction !== 'allied' || !st.life) return;
        const lifeCfg = sanitizeBaseLifeConfig(state.adminConfig.baseLife);
        const policyCfg = sanitizeAutoBuildPolicyConfig(
          lifeCfg.autoBuild?.policy
        );
        const day = Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0));
        const daysPerMonth = Math.max(
          1,
          Math.floor(state.adminConfig.worldTime?.daysPerMonth ?? 30)
        );
        const nextGov = { ...(st.life.gov ?? {}) };
        delete nextGov.autoBuild;
        if (policy === null) {
          delete nextGov.manual;
          nextGov.policyChangedBy = 'government';
          delete nextGov.policyChangedReason;
        } else {
          nextGov.manual = {
            policy,
            untilDay: computeManualOverrideUntilDay(
              day,
              daysPerMonth,
              policyCfg.overrideMinDays
            ),
          };
          nextGov.policyChangedBy = 'commander';
          delete nextGov.policyChangedReason;
        }
        const nextLife: BaseLifeState = { ...st.life };
        if (Object.keys(nextGov).length > 0) {
          nextLife.gov = nextGov;
        } else {
          delete nextLife.gov;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: {
                ...st,
                life: nextLife,
              },
            },
          },
          hasSaveData: true,
        });
      },

      pinBaseBuild: (sectorId, buildingId) => {
        const state = get();
        const st = state.pilot.baseStates?.[sectorId];
        if (!st || st.faction !== 'allied' || !st.life) return;
        const nextGov = { ...(st.life.gov ?? {}) };
        const cleanId =
          typeof buildingId === 'string' && buildingId.trim().length > 0
            ? buildingId.trim()
            : null;
        if (cleanId === null) {
          delete nextGov.pinned;
        } else {
          nextGov.pinned = cleanId;
          if (
            nextGov.pausedUntil &&
            nextGov.pausedUntil[cleanId] !== undefined
          ) {
            const nextPaused = { ...nextGov.pausedUntil };
            delete nextPaused[cleanId];
            if (Object.keys(nextPaused).length > 0) {
              nextGov.pausedUntil = nextPaused;
            } else {
              delete nextGov.pausedUntil;
            }
          }
        }
        const nextLife: BaseLifeState = { ...st.life };
        if (Object.keys(nextGov).length > 0) {
          nextLife.gov = nextGov;
        } else {
          delete nextLife.gov;
        }
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: {
                ...st,
                life: nextLife,
              },
            },
          },
          hasSaveData: true,
        });
      },

      doScoutMission: (sectorId, missionId) => {
        const state = get();
        const res = scoutMissionAtBase(
          state.pilot,
          sectorId,
          missionId,
          state.adminConfig.baseLife
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return { ok: true };
        }
        return { ok: false, reason: res.reason };
      },

      hireManager: (id, payer) => {
        const state = get();
        const res = applyHireManager(
          state.pilot,
          id,
          payer,
          state.adminConfig.nation
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true, cost: res.cost };
        }
        return { ok: false, reason: res.reason };
      },

      assignManager: (id, sectorId) => {
        const state = get();
        const res = applyAssignManager(
          state.pilot,
          id,
          sectorId,
          state.adminConfig.nation,
          state.adminConfig.baseLife
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true };
        }
        return { ok: false, reason: res.reason };
      },

      recallManager: (id) => {
        const state = get();
        const res = applyRecallManager(
          state.pilot,
          id,
          state.adminConfig.nation
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true };
        }
        return { ok: false, reason: res.reason };
      },

      dismissManager: (id) => {
        const state = get();
        const res = applyDismissManager(
          state.pilot,
          id,
          state.adminConfig.nation
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true };
        }
        return { ok: false, reason: res.reason };
      },

      setManagerLock: (id, on) => {
        const state = get();
        const res = applySetManagerLock(
          state.pilot,
          id,
          on,
          state.adminConfig.nation
        );
        if (res.ok && res.pilot) {
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true };
        }
        return { ok: false, reason: res.reason };
      },

      setManagersAuto: (on) => {
        const state = get();
        const res = applySetManagersAuto(
          state.pilot,
          on,
          state.adminConfig.nation
        );
        if (res.ok && res.pilot) {
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true };
        }
        return { ok: false, reason: res.reason };
      },

      resolveInboxItem: (id, choice, payer, editedAmount) => {
        const state = get();
        const res = resolveNationInboxItem(
          state.pilot,
          id,
          choice,
          payer,
          state.adminConfig.nation,
          state.adminConfig.baseLife,
          'commander',
          editedAmount
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true, item: res.item };
        }
        return { ok: false, reason: res.reason };
      },

      approveReinforceRequests: (limit) => {
        const state = get();
        const { pilot, ...summary } = approveReinforceRequests(
          state.pilot,
          limit,
          state.adminConfig
        );
        if (summary.approved > 0) {
          soundFx.playConfirm();
          set({ pilot: refreshBaseEffects(pilot, state.adminConfig), hasSaveData: true });
        }
        return summary;
      },

      setCmdrNationSharePct: (pct) => {
        const state = get();
        if (!state.pilot) return;
        const safePct = Number.isFinite(pct)
          ? Math.max(0, Math.min(100, Math.round(pct)))
          : sanitizeCommanderFleetsConfig(state.adminConfig?.fleets?.commander)
              .upkeepNationPct;
        set({
          pilot: {
            ...state.pilot,
            cmdrNationSharePct: safePct,
          },
          hasSaveData: true,
        });
      },

      withdrawNationToCommander: (amount) => {
        const state = get();
        const res = applyWithdrawNationToCommander(
          state.pilot,
          amount,
          state.adminConfig.nation
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return {
            ok: true,
            amount: res.amount,
            remainingLimit: res.remainingLimit,
          };
        }
        return {
          ok: false,
          reason: res.reason,
          ...(res.remainingLimit !== undefined
            ? { remainingLimit: res.remainingLimit }
            : {}),
        };
      },

      exchangeNationWp: (wp) => {
        const state = get();
        const res = applyExchangeNationWp(state.pilot, wp, state.adminConfig);
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return {
            ok: true,
            wpSpent: res.wpSpent,
            crGained: res.crGained,
            remaining: res.remaining,
          };
        }
        return {
          ok: false,
          reason: res.reason,
          ...(res.remaining !== undefined ? { remaining: res.remaining } : {}),
        };
      },

      buyIntelItem: (itemId, payer) => {
        const state = get();
        const res = applyBuyIntelItem(
          state.pilot,
          itemId,
          payer,
          state.adminConfig
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return {
            ok: true,
            ...(res.item ? { item: res.item } : {}),
          };
        }
        return {
          ok: false,
          ...(res.reason ? { reason: res.reason } : {}),
        };
      },

      summonIntelMerchant: () => {
        const state = get();
        const res = applySummonIntelMerchant(
          state.pilot,
          Math.floor(state.pilot.worldClock.worldDay),
          state.adminConfig,
          Math.random
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return { ok: true };
        }
        return {
          ok: false,
          ...(res.reason ? { reason: res.reason } : {}),
          ...(res.daysLeft !== undefined ? { daysLeft: res.daysLeft } : {}),
        };
      },

      transferNationToBase: (sectorId, cr, wp) => {
        const state = get();
        const res = applyTransferNationToBase(
          state.pilot,
          sectorId,
          cr,
          wp,
          state.adminConfig.baseLife,
          state.adminConfig.nation,
          state.adminConfig.baseBuffs,
          state.adminConfig.nationBuffs
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
          return {
            ok: true,
            sentCr: res.sentCr,
            sentWp: res.sentWp,
            maxCr: res.maxCr,
            maxWp: res.maxWp,
          };
        }
        return {
          ok: false,
          ...(res.reason ? { reason: res.reason } : {}),
          sentCr: res.sentCr,
          sentWp: res.sentWp,
          maxCr: res.maxCr,
          maxWp: res.maxWp,
        };
      },

      takeoverRepair: (sectorId) => {
        const state = get();
        const day = Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0));
        const res = applyTakeoverRepairStep(
          state.pilot,
          sectorId,
          day,
          'player',
          {
            baseCaptureCfg: state.adminConfig.baseCapture,
            baseSiegeCfg: state.adminConfig.baseSiege,
            baseLifeCfg: state.adminConfig.baseLife,
            baseTypesCfg: state.adminConfig.baseTypes,
          }
        );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      setPolicySlot: (slot, id, group) => {
        const state = get();
        const res = group
          ? applySetPolicySlot(
              state.pilot,
              group,
              slot,
              id,
              state.adminConfig.nation,
              state.adminConfig.baseLife
            )
          : applySetPolicySlot(
              state.pilot,
              slot,
              id,
              state.adminConfig.nation,
              state.adminConfig.baseLife
            );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true };
        }
        return {
          ok: false,
          reason: res.reason,
          ...(res.conflictWith ? { conflictWith: res.conflictWith } : {}),
        };
      },

      setPolicySlotAuto: (slot, group) => {
        const state = get();
        const res = group
          ? applySetPolicySlotAuto(
              state.pilot,
              group,
              slot,
              state.adminConfig.nation
            )
          : applySetPolicySlotAuto(
              state.pilot,
              slot,
              state.adminConfig.nation
            );
        if (res.ok && res.pilot) {
          soundFx.playConfirm();
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ok: true };
        }
        return { ok: false, reason: res.reason };
      },

      launchWorldOp: (kind, targetId) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = launchWorldOpForFaction(
          state.pilot,
          'allied',
          kind,
          targetId ?? null,
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          soundFx.playConfirm();
          const newsCap = Math.max(
            0,
            Math.floor(sanitizeBaseLifeConfig(state.adminConfig.baseLife).newsSize)
          );
          const combinedNews = [
            ...(res.pilot.worldNews ?? []),
            ...res.news,
          ];
          const pilotWithNews: PilotAccount = {
            ...res.pilot,
            worldNews:
              newsCap === 0
                ? []
                : combinedNews.length > newsCap
                ? combinedNews.slice(combinedNews.length - newsCap)
                : combinedNews,
          };
          const nextPilot = refreshBaseEffects(pilotWithNews, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ...res, pilot: nextPilot };
        }
        return res;
      },

      runCounterSabotageAuto: (opId) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = runCounterSabotageAutoNow(
          state.pilot,
          opId,
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          const newsCap = Math.max(
            0,
            Math.floor(sanitizeBaseLifeConfig(state.adminConfig.baseLife).newsSize)
          );
          const combinedNews = [
            ...(res.pilot.worldNews ?? []),
            ...(res.news ? [res.news] : []),
          ];
          const pilotWithNews: PilotAccount = {
            ...res.pilot,
            worldNews:
              newsCap === 0
                ? []
                : combinedNews.length > newsCap
                ? combinedNews.slice(combinedNews.length - newsCap)
                : combinedNews,
          };
          const nextPilot = refreshBaseEffects(pilotWithNews, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
        }
        return { ok: res.ok, won: res.won };
      },

      runCounterAttackAuto: (opId) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = runCounterAttackAutoNow(
          state.pilot,
          opId,
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
        }
        return { ok: res.ok, won: res.won };
      },

      runConvoyAmbushAuto: (convoyId) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = runConvoyAmbushAutoNow(
          state.pilot,
          convoyId,
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
        }
        return { ok: res.ok, won: res.won };
      },

      runConvoyInterceptAuto: (convoyId, baseId, missionId) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = runConvoyInterceptAutoNow(
          state.pilot,
          convoyId,
          baseId,
          missionId,
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
        }
        return { ok: res.ok, won: res.won, creditLoot: res.creditLoot };
      },

      buyGearOrder: (buyer, fromSectorId, toSectorId, level, count, opts) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = buyGear(
          state.pilot,
          buyer,
          fromSectorId,
          toSectorId,
          level,
          count,
          state.adminConfig,
          { ...opts, day: opts?.day ?? worldDay }
        );
        if (res.ok) {
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ...res, pilot: nextPilot };
        }
        return res;
      },

      setNationGearPrice: (overridePct) => {
        const state = get();
        const nextPilot = setNationGearPriceOverride(
          state.pilot,
          'allied',
          overridePct
        );
        set({ pilot: nextPilot, hasSaveData: true });
      },

      startNationEventAction: (rowId, scaleId = 'normal') => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = startNationEvent(
          state.pilot,
          rowId,
          scaleId,
          'allied',
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      payEndFinancialScandalAction: () => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = payToEndFinancialScandal(
          state.pilot,
          'allied',
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok, costCr: res.costCr };
      },

      startPaidBaseEventAction: (
        sectorId,
        rowId,
        scaleId = 'normal',
        extendFleetIds
      ) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = startPaidBaseEvent(
          state.pilot,
          sectorId,
          rowId,
          scaleId,
          worldDay,
          state.adminConfig,
          { extendFleetIds, initiatedBy: 'commander' }
        );
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      depositBaseEventFundAction: (sectorId, amountCr) => {
        const state = get();
        const res = depositToBaseEventFund(state.pilot, sectorId, amountCr);
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok, reason: res.reason };
      },

      transferBaseFundToEventFundAction: (sectorId, amountCr) => {
        const state = get();
        const res = transferBaseFundToEventFund(state.pilot, sectorId, amountCr);
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok, reason: res.reason };
      },

      resolveBaseEventCardAction: (sectorId, rowId, choiceId, buildingId) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = resolveBaseEventCard(
          state.pilot,
          sectorId,
          rowId,
          choiceId,
          worldDay,
          state.adminConfig,
          { buildingId }
        );
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return { ok: res.ok, costCr: res.costCr };
      },

      setBaseGearPrice: (sectorId, overridePct) => {
        const state = get();
        const nextPilot = setBaseGearPriceOverride(
          state.pilot,
          sectorId,
          overridePct
        );
        set({ pilot: nextPilot, hasSaveData: true });
      },

      setBaseGearMarketAutoFlag: (sectorId, enabled) => {
        const state = get();
        const nextPilot = setBaseGearMarketAuto(state.pilot, sectorId, enabled);
        set({ pilot: nextPilot, hasSaveData: true });
      },

      runGearShipmentAmbushAuto: (shipmentId) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = runGearShipmentAmbushAutoNow(
          state.pilot,
          shipmentId,
          worldDay,
          state.adminConfig
        );
        if (res.ok) {
          const nextPilot = refreshBaseEffects(res.pilot, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
        }
        return { ok: res.ok, won: res.won };
      },

      allInGearShipmentRescue: (shipmentId, fromSectorId) => {
        const state = get();
        if (isBattleActive(state)) {
          return { ok: false, reason: 'battle_active' };
        }
        const shipment = (state.pilot.gearShipments ?? []).find(
          (s) => s.id === shipmentId && s.status === 'ambushed'
        );
        if (!shipment) {
          return { ok: false, reason: 'not_found' };
        }
        let missionBaseId = fromSectorId;
        let missionId = shipment.ambushMissionId;
        for (const [sid, bs] of Object.entries(state.pilot.baseStates ?? {})) {
          const found = bs?.life?.missions?.find(
            (m) => m.kind === 'ho_tong_gear' && m.gearShipmentId === shipment.id
          );
          if (found) {
            missionBaseId = sid;
            missionId = found.id;
            break;
          }
        }
        if (!missionId) {
          return { ok: false, reason: 'no_mission' };
        }
        state.startBattle(missionBaseId, {
          kind: 'mission',
          sourceId: missionId,
        });
        return { ok: true };
      },

      allInAttack: (eventId, fromSectorId) => {
        const state = get();
        if (isBattleActive(state)) {
          return { ok: false, reason: 'battle_active' };
        }
        const plan = computeAllInAttackPlan(
          state.pilot,
          eventId,
          fromSectorId,
          state.adminConfig
        );
        if (!plan.ok || !plan.event) {
          return { ok: false, reason: plan.reason ?? 'not_available' };
        }
        const battleState = createInitialBattleState(
          state.pilot,
          plan.targetSectorId,
          Math.random,
          null,
          state.adminConfig,
          'mission',
          plan.event.finalMissionId ?? null,
          plan.includeLeader ? plan.row?.prizeMult : 1,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          {
            eventId: plan.event.id,
            isAllIn: true,
            allySizeOverride: plan.allySize,
            enemySizeOverride: plan.enemySize,
            includeLeader: plan.includeLeader,
          }
        );
        set({
          battle: battleState,
          screen: 'BATTLE',
          selectedSectorId: plan.targetSectorId,
          hasSaveData: true,
        });
        return {
          ok: true,
          allySize: battleState.units.filter((u) => u.side === 'ally').length,
          enemySize: battleState.units.filter((u) => u.side === 'enemy').length,
        };
      },

      launchAlliedMothership: (opts) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = launchMothershipForFaction(
          state.pilot,
          'allied',
          worldDay,
          state.adminConfig,
          Math.random,
          {
            hostSectorId: opts?.hostSectorId,
            skipYearCheck: opts?.skipYearCheck,
          }
        );
        if (!res.ok || !res.event) {
          return { ok: false, reason: res.reason ?? 'launch_failed' };
        }
        set({ pilot: res.pilot, hasSaveData: true });
        return { ok: true, eventId: res.event.id };
      },

      adminSpawnWorldOp: (faction, kind, targetId, subKind) => {
        const state = get();
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const res = launchWorldOpForFaction(
          state.pilot,
          faction,
          kind,
          targetId ?? null,
          worldDay,
          state.adminConfig,
          Math.random,
          { free: true, skipQuietCheck: true, subKind }
        );
        if (res.ok) {
          const newsCap = Math.max(
            0,
            Math.floor(sanitizeBaseLifeConfig(state.adminConfig.baseLife).newsSize)
          );
          const combinedNews = [
            ...(res.pilot.worldNews ?? []),
            ...res.news,
          ];
          const pilotWithNews: PilotAccount = {
            ...res.pilot,
            worldNews:
              newsCap === 0
                ? []
                : combinedNews.length > newsCap
                ? combinedNews.slice(combinedNews.length - newsCap)
                : combinedNews,
          };
          const nextPilot = refreshBaseEffects(pilotWithNews, state.adminConfig);
          set({ pilot: nextPilot, hasSaveData: true });
          return { ...res, pilot: nextPilot };
        }
        return res;
      },

      adminClearWorldOps: () => {
        const state = get();
        const cleared = clearAllWorldOps(state.pilot);
        const nextPilot = refreshBaseEffects(cleared, state.adminConfig);
        set({ pilot: nextPilot, hasSaveData: true });
      },

      repairBaseHp: (sectorId) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, reason: 'busy' };
        }
        const res = applyBaseRepair(
          state.pilot,
          sectorId,
          { hp: true },
          state.adminConfig.baseSiege,
          state.adminConfig.baseLife,
          state.adminConfig.baseTypes
        );
        if (!res.ok) {
          return {
            ok: false,
            reason: res.reason,
            ...(res.cost !== undefined ? { cost: res.cost } : {}),
          };
        }
        soundFx.playConfirm();
        set({ pilot: res.pilot, hasSaveData: true });
        return {
          ok: true,
          cost: res.cost,
          healed: res.healed?.hp ?? 0,
        };
      },

      repairBaseShield: (sectorId) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, reason: 'busy' };
        }
        const res = applyBaseRepair(
          state.pilot,
          sectorId,
          { shield: true },
          state.adminConfig.baseSiege,
          state.adminConfig.baseLife,
          state.adminConfig.baseTypes
        );
        if (!res.ok) {
          return {
            ok: false,
            reason: res.reason,
            ...(res.cost !== undefined ? { cost: res.cost } : {}),
          };
        }
        soundFx.playConfirm();
        set({ pilot: res.pilot, hasSaveData: true });
        return {
          ok: true,
          cost: res.cost,
          healed: res.healed?.shield ?? 0,
        };
      },

      clearRaidNotice: () => set({ lastRaidNotice: null }),

      advanceMonth: () => {
        const state = get();
        const worldTime = sanitizeWorldTimeConfig(state.adminConfig.worldTime);
        const clock = sanitizeWorldClock(state.pilot.worldClock);
        const nowMs = Date.now();
        const targetWorldDay =
          clock.nextMonthAtDay !== null && clock.nextMonthAtDay !== undefined
            ? clock.nextMonthAtDay
            : clock.worldDay + worldTime.daysPerMonth;
        const nextMonthAtDay = targetWorldDay + worldTime.daysPerMonth;
        const updatedClock = {
          ...clock,
          worldDay: targetWorldDay,
          nextMonthAtDay,
          lastTickAt:
            clock.lastTickAt === null
              ? nowMs
              : Math.max(clock.lastTickAt, nowMs),
          speedMode: 'custom' as const,
          secondsPerDay: getDerivedSecondsPerDay(worldTime),
        };
        const res = runMonthTick(
          {
            ...state,
            pilot: {
              ...state.pilot,
              worldClock: updatedClock,
            },
          },
          Math.random
        );
        soundFx.playConfirm();
        set({
          ...res.patch,
          lastMonthTicks: {
            lastSummary: res.summary,
            count: 1,
          },
        });
        return res.summary;
      },

      tickWorldClock: (nowMs = Date.now(), opts) => {
        const state = get();
        const battleActive = isBattleActive(state);
        const worldTime = sanitizeWorldTimeConfig(state.adminConfig.worldTime);
        const tickResult = tickWorld(
          state.pilot.worldClock,
          worldTime,
          nowMs,
          battleActive
        );
        const pilotWithClock: PilotAccount = {
          ...state.pilot,
          worldClock: tickResult.clock,
        };

        if (battleActive) {
          const nextPendingMonths = Math.min(
            worldTime.maxMonthsPerTick,
            state.pendingMonthTicks + tickResult.monthsDue
          );
          const nextPendingDays = Math.min(
            Math.floor(worldTime.maxCatchUpDays),
            state.pendingDays + tickResult.daysCrossed
          );
          const merchantBattleRes = advanceIntelMerchantToDay(
            pilotWithClock,
            Math.floor(pilotWithClock.worldClock.worldDay),
            state.adminConfig,
            Math.random,
            true,
            { fallbackStartDay: Math.floor(state.pilot.worldClock.worldDay) }
          );
          set({
            pilot: merchantBattleRes.changed
              ? merchantBattleRes.pilot
              : pilotWithClock,
            pendingMonthTicks: nextPendingMonths,
            pendingDays: nextPendingDays,
          });
          return tickResult;
        }

        const baseLifeCfg = sanitizeBaseLifeConfig(state.adminConfig.baseLife);
        const lifeRes = baseLifeCfg.switches.life
          ? advanceBaseLifeToDay(
              pilotWithClock,
              baseLifeCfg,
              Math.random,
              Math.floor(state.pilot.worldClock.worldDay),
              state.adminConfig.baseSiege,
              state.adminConfig.nation,
              state.adminConfig.worldTime,
              state.adminConfig.baseBuffs,
              state.adminConfig.baseCapture,
              state.adminConfig.baseTypes,
              state.adminConfig.forceCommit,
              state.adminConfig
            )
          : state.adminConfig.nation?.switches?.managers
            ? {
                pilot: refreshBaseEffects(
                  processManagerTransferArrivals(
                    pilotWithClock,
                    Math.floor(pilotWithClock.worldClock.worldDay),
                    state.adminConfig.nation,
                    baseLifeCfg
                  ),
                  state.adminConfig
                ),
                blocksRun: 0,
                news: [],
                raidNotices: [],
              }
            : { pilot: pilotWithClock, blocksRun: 0, news: [], raidNotices: [] };
        const autoTickRes = advanceAutoRunsToWorldDay(
          lifeRes.pilot,
          lifeRes.pilot.worldClock.worldDay,
          state.adminConfig,
          Math.random,
          {
            onApplyMissionWin: applyMissionBattleWin,
            onSecurityJump: applySecurityJump,
            onRecordSecurityEvent: recordSecurityEvent,
          }
        );
        const pilotAfterAutoTick: PilotAccount = (() => {
          if (!autoTickRes.changed) return lifeRes.pilot;
          if (autoTickRes.news.length === 0) return autoTickRes.pilot;
          const newsCap = Math.max(0, Math.floor(baseLifeCfg.newsSize));
          const combined = [
            ...(autoTickRes.pilot.worldNews ?? []),
            ...autoTickRes.news,
          ];
          return {
            ...autoTickRes.pilot,
            worldNews:
              newsCap === 0
                ? []
                : combined.length > newsCap
                  ? combined.slice(combined.length - newsCap)
                  : combined,
          };
        })();
        const merchantRes = advanceIntelMerchantToDay(
          pilotAfterAutoTick,
          Math.floor(pilotAfterAutoTick.worldClock.worldDay),
          state.adminConfig,
          Math.random,
          false,
          { fallbackStartDay: Math.floor(state.pilot.worldClock.worldDay) }
        );
        const pilotAfterLife = updateWorldLevelPeaks(
          merchantRes.changed ? merchantRes.pilot : pilotAfterAutoTick,
          state.adminConfig
        );

        const monthCap =
          opts?.maxMonthsBudget !== undefined
            ? Math.max(
                0,
                Math.min(
                  worldTime.maxMonthsPerTick,
                  Math.floor(opts.maxMonthsBudget)
                )
              )
            : worldTime.maxMonthsPerTick;
        const totalMonthsDue = Math.min(
          monthCap,
          state.pendingMonthTicks + tickResult.monthsDue
        );
        if (totalMonthsDue > 0) {
          const applied = applyQueuedMonthTicks(
            {
              ...state,
              pilot: pilotAfterLife,
            },
            totalMonthsDue,
            Math.random
          );
          const pilotWithWorldNews = maybeEmitWorldLevelNews(
            applied.patch.pilot ?? pilotAfterLife,
            state.adminConfig,
            undefined,
            baseLifeCfg.newsSize
          );
          const rookieTick = stepRookieBoostOnWorldDayTick(
            pilotWithWorldNews,
            state.adminConfig
          );
          const mergedRaidNotices =
            lifeRes.raidNotices.length > 0
              ? [
                  ...lifeRes.raidNotices,
                  ...(applied.patch.lastRaidNotice ?? []),
                ]
              : applied.patch.lastRaidNotice;
          set({
            ...applied.patch,
            pilot: rookieTick.pilot,
            ...(rookieTick.pushBanner
              ? {
                  systemToastQueue: appendSystemBanner(
                    state.systemToastQueue,
                    ROOKIE_BOOST_BANNER_MSG
                  ),
                }
              : {}),
            ...(mergedRaidNotices && mergedRaidNotices.length > 0
              ? { lastRaidNotice: mergedRaidNotices }
              : {}),
            pendingMonthTicks: 0,
            pendingDays: 0,
            lastMonthTicks: {
              lastSummary: applied.lastSummary,
              count: applied.count,
            },
          });
        } else {
          const pilotWithWorldNews = maybeEmitWorldLevelNews(
            pilotAfterLife,
            state.adminConfig,
            undefined,
            baseLifeCfg.newsSize
          );
          const rookieTick = stepRookieBoostOnWorldDayTick(
            pilotWithWorldNews,
            state.adminConfig
          );
          set({
            pilot: rookieTick.pilot,
            ...(rookieTick.pushBanner
              ? {
                  systemToastQueue: appendSystemBanner(
                    state.systemToastQueue,
                    ROOKIE_BOOST_BANNER_MSG
                  ),
                }
              : {}),
            ...(lifeRes.raidNotices.length > 0
              ? { lastRaidNotice: lifeRes.raidNotices }
              : {}),
            ...(state.pendingMonthTicks !== 0 || state.pendingDays !== 0
              ? { pendingMonthTicks: 0, pendingDays: 0 }
              : {}),
          });
        }
        return tickResult;
      },

      cancelWorldCatchUp: () => {
        activeCatchUpRunId += 1;
        activeCatchUpRunning = false;
        if (get().worldCatchUp !== null) {
          set({ worldCatchUp: null });
        }
      },

      runWorldCatchUp: async (opts) => {
        if (activeCatchUpRunning) {
          return {
            daysCrossed: 0,
            monthsApplied: 0,
            stepsRun: 0,
            interrupted: false,
            totalMissedDays: 0,
            skippedConcurrent: true,
          };
        }

        const nowMs = opts?.nowMs ?? Date.now();
        const mode = opts?.mode ?? 'banner';
        const manageOverlay = opts?.manageOverlay ?? mode === 'banner';
        const initialState = get();
        const worldTime = sanitizeWorldTimeConfig(
          initialState.adminConfig.worldTime
        );
        const estimate = estimateMissedWorldDays(
          initialState.pilot.worldClock,
          worldTime,
          nowMs,
          isBattleActive(initialState)
        );

        if (!estimate.needsStepped) {
          const prevPending = initialState.pendingMonthTicks;
          const battleActiveNow = isBattleActive(initialState);
          const res = get().tickWorldClock(nowMs);
          const monthsApplied = battleActiveNow
            ? 0
            : Math.min(worldTime.maxMonthsPerTick, prevPending + res.monthsDue);
          return {
            daysCrossed: res.daysCrossed,
            monthsApplied,
            stepsRun: 1,
            interrupted: false,
            totalMissedDays: estimate.daysToCross,
            skippedConcurrent: false,
          };
        }

        const myRunId = ++activeCatchUpRunId;
        activeCatchUpRunning = true;
        try {
          const yieldFrame = opts?.yieldFrame ?? waitCatchUpFrame;
          const totalDays = Math.max(
            1,
            estimate.daysToCross || Math.ceil(estimate.missedDays)
          );
          let stepDays = Math.max(
            1,
            Math.min(
              CATCH_UP_DEFAULT_STEP_DAYS,
              opts?.maxStepDays ?? CATCH_UP_DEFAULT_STEP_DAYS
            )
          );
          let remainingMonthBudget = worldTime.maxMonthsPerTick;
          let totalDaysCrossed = 0;
          let totalMonthsApplied = 0;
          let lastAppliedMonthSummary: MonthAdvanceSummary | null = null;
          let stepsRun = 0;
          let interrupted = false;

          // If elapsed time exceeded maxCatchUpDays, anchor lastTickAt to the cap boundary
          // so interrupting mid-catch-up never replays capped-out days or loses remaining days.
          if (estimate.needsAnchorClamp) {
            set((s) => ({
              pilot: {
                ...s.pilot,
                worldClock: {
                  ...s.pilot.worldClock,
                  lastTickAt: estimate.effectiveStartMs,
                },
              },
            }));
          }

          if (manageOverlay) {
            set({
              worldCatchUp: {
                active: true,
                mode,
                phase: 'running',
                totalDays,
                doneDays: 0,
                remainingDays: totalDays,
                startedAtMs: Date.now(),
              },
            });
          } else {
            const existing = get().worldCatchUp;
            if (existing && existing.active) {
              set({
                worldCatchUp: {
                  ...existing,
                  totalDays,
                  doneDays: 0,
                  remainingDays: totalDays,
                },
              });
            }
          }

          while (true) {
            if (activeCatchUpRunId !== myRunId) {
              interrupted = true;
              break;
            }
            if (opts?.shouldAbort?.()) {
              interrupted = true;
              break;
            }
            const cur = get();
            if (isBattleActive(cur) || cur.pilot.worldClock.paused) {
              interrupted = true;
              break;
            }
            if (mode === 'banner' && cur.screen === 'TITLE') {
              interrupted = true;
              break;
            }

            const currentLastTickAt =
              cur.pilot.worldClock.lastTickAt ?? estimate.effectiveStartMs;
            if (currentLastTickAt >= estimate.targetEndMs - 1) {
              break;
            }

            const stepNowMs = computeNextCatchUpStepMs(
              currentLastTickAt,
              estimate.targetEndMs,
              stepDays,
              estimate.msPerDay
            );

            const t0 =
              typeof performance !== 'undefined' &&
              typeof performance.now === 'function'
                ? performance.now()
                : Date.now();
            const prevPending = cur.pendingMonthTicks;
            const res = get().tickWorldClock(stepNowMs, {
              maxMonthsBudget: remainingMonthBudget,
            });
            const stepElapsedMs =
              (typeof performance !== 'undefined' &&
              typeof performance.now === 'function'
                ? performance.now()
                : Date.now()) - t0;

            stepsRun += 1;
            totalDaysCrossed += res.daysCrossed;

            const appliedThisStep = Math.min(
              remainingMonthBudget,
              prevPending + res.monthsDue
            );
            if (appliedThisStep > 0) {
              totalMonthsApplied += appliedThisStep;
              remainingMonthBudget = Math.max(
                0,
                remainingMonthBudget - appliedThisStep
              );
              const latestSummary = get().lastMonthTicks?.lastSummary ?? null;
              if (latestSummary) {
                lastAppliedMonthSummary = latestSummary;
              }
            }

            stepDays = adjustCatchUpStepDays(stepDays, stepElapsedMs);

            const afterLastTickAt =
              get().pilot.worldClock.lastTickAt ?? stepNowMs;
            const remainingDays = Math.max(
              0,
              Math.ceil(
                (estimate.targetEndMs - afterLastTickAt) / estimate.msPerDay
              )
            );
            const doneDays = Math.min(
              totalDays,
              Math.max(totalDaysCrossed, totalDays - remainingDays)
            );
            const curOverlay = get().worldCatchUp;
            if (curOverlay && curOverlay.active && activeCatchUpRunId === myRunId) {
              set({
                worldCatchUp: {
                  ...curOverlay,
                  totalDays,
                  doneDays,
                  remainingDays,
                },
              });
            }

            if (stepNowMs >= estimate.targetEndMs) {
              break;
            }

            await yieldFrame();
          }

          if (totalMonthsApplied > 0 && lastAppliedMonthSummary) {
            set({
              lastMonthTicks: {
                lastSummary: lastAppliedMonthSummary,
                count: totalMonthsApplied,
              },
            });
          }

          if (manageOverlay && activeCatchUpRunId === myRunId) {
            set({ worldCatchUp: null });
          }

          return {
            daysCrossed: totalDaysCrossed,
            monthsApplied: totalMonthsApplied,
            stepsRun,
            interrupted,
            totalMissedDays: estimate.daysToCross,
            skippedConcurrent: false,
          };
        } finally {
          if (activeCatchUpRunId === myRunId) {
            activeCatchUpRunning = false;
          }
        }
      },

      setWorldMonthSeconds: (monthSeconds, nowMs = Date.now()) => {
        const state = get();
        const oldWorldTime = sanitizeWorldTimeConfig(state.adminConfig.worldTime);
        const oldClock = sanitizeWorldClock(state.pilot.worldClock);
        const battleActive = isBattleActive(state);

        const preparedOldClock = {
          ...oldClock,
          speedMode: 'custom' as const,
          secondsPerDay: getDerivedSecondsPerDay(oldWorldTime),
        };
        const settledClock =
          battleActive && oldWorldTime.pauseInBattle
            ? {
                ...preparedOldClock,
                lastTickAt:
                  preparedOldClock.lastTickAt === null
                    ? nowMs
                    : Math.max(preparedOldClock.lastTickAt, nowMs),
              }
            : settleWorldClock(
                preparedOldClock,
                nowMs,
                oldWorldTime.maxCatchUpDays
              );

        const nextWorldTime = sanitizeWorldTimeConfig({
          ...oldWorldTime,
          monthSeconds,
        });
        const nextClock = {
          ...settledClock,
          speedMode: 'custom' as const,
          secondsPerDay: getDerivedSecondsPerDay(nextWorldTime),
          nextMonthAtDay: oldClock.nextMonthAtDay ?? null,
        };

        set({
          adminConfig: {
            ...state.adminConfig,
            worldTime: nextWorldTime,
          },
          pilot: {
            ...state.pilot,
            worldClock: nextClock,
          },
        });
      },

      setWorldPaused: (paused, nowMs = Date.now()) => {
        const state = get();
        const worldTime = sanitizeWorldTimeConfig(state.adminConfig.worldTime);
        const clock = sanitizeWorldClock(state.pilot.worldClock);
        const battleActive = isBattleActive(state);
        const preparedClock = {
          ...clock,
          speedMode: 'custom' as const,
          secondsPerDay: getDerivedSecondsPerDay(worldTime),
        };
        const settledClock =
          battleActive && worldTime.pauseInBattle
            ? {
                ...preparedClock,
                lastTickAt:
                  preparedClock.lastTickAt === null
                    ? nowMs
                    : Math.max(preparedClock.lastTickAt, nowMs),
              }
            : settleWorldClock(preparedClock, nowMs, worldTime.maxCatchUpDays);

        set({
          pilot: {
            ...state.pilot,
            worldClock: {
              ...settledClock,
              paused: Boolean(paused),
            },
          },
        });
      },

      clearLastMonthTicks: () => set({ lastMonthTicks: null }),

      hireWingmanAtBase: (sectorId, classId = 'interceptor') => {
        const state = get();
        const res = hirePilotForNextBattle(
          state.pilot,
          sectorId,
          classId,
          state.adminConfig.nationBuffs
        );
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      acceptMissionAtBase: (sectorId) => {
        const state = get();
        const res = acceptBaseBonusMission(state.pilot, sectorId);
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      useEngineerAtBase: (sectorId) => {
        const state = get();
        const res = applyBaseEngineerBoost(state.pilot, sectorId);
        if (res.ok) {
          soundFx.playConfirm();
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      setInventoryFilterState: (patch) => {
        set((state) => ({
          inventoryFilterState: {
            ...state.inventoryFilterState,
            ...patch,
          },
        }));
      },

      resetInventoryFilterState: () => {
        set({ inventoryFilterState: getDefaultInventoryFilterState() });
      },

      setQuickSellConfig: (patch) => {
        set((state) => ({
          quickSellConfig: {
            ...state.quickSellConfig,
            ...patch,
          },
        }));
      },

      toggleItemLock: (instanceId) => {
        soundFx.playClick();
        set((state) => ({
          pilot: {
            ...state.pilot,
            inventory: state.pilot.inventory.map((it) =>
              it.instanceId === instanceId ? { ...it, locked: !it.locked } : it
            ),
          },
          hasSaveData: true,
        }));
      },

      toggleItemFavorite: (instanceId) => {
        soundFx.playClick();
        set((state) => ({
          pilot: {
            ...state.pilot,
            inventory: state.pilot.inventory.map((it) =>
              it.instanceId === instanceId
                ? { ...it, favorited: !it.favorited }
                : it
            ),
          },
          hasSaveData: true,
        }));
      },

      markItemSeen: (instanceId) => {
        const state = get();
        const target = state.pilot.inventory.find(
          (it) => it.instanceId === instanceId
        );
        if (!target || !target.isNew) return;
        set({
          pilot: {
            ...state.pilot,
            inventory: state.pilot.inventory.map((it) =>
              it.instanceId === instanceId ? { ...it, isNew: false } : it
            ),
          },
        });
      },

      bulkSetItemLock: (instanceIds, locked) => {
        if (instanceIds.length === 0) return;
        const idSet = new Set(instanceIds);
        soundFx.playClick();
        set((state) => ({
          pilot: {
            ...state.pilot,
            inventory: state.pilot.inventory.map((it) =>
              idSet.has(it.instanceId) ? { ...it, locked } : it
            ),
          },
          hasSaveData: true,
        }));
      },

      bulkSellItems: (instanceIds) => {
        const state = get();
        if (instanceIds.length === 0) {
          return { soldCount: 0, creditsEarned: 0 };
        }
        const idSet = new Set(instanceIds);
        const soldItems: ItemInstance[] = [];
        const remaining: ItemInstance[] = [];
        let creditsEarned = 0;

        for (const it of state.pilot.inventory) {
          if (
            idSet.has(it.instanceId) &&
            !it.locked &&
            getItemEquippedByGear(state.pilot.gears, it.instanceId) === null
          ) {
            soldItems.push(it);
            creditsEarned += getSellPrice(it);
          } else {
            remaining.push(it);
          }
        }

        if (soldItems.length === 0) {
          return { soldCount: 0, creditsEarned: 0 };
        }

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            credits: state.pilot.credits + creditsEarned,
            inventory: remaining,
          },
          hasSaveData: true,
        });
        return { soldCount: soldItems.length, creditsEarned };
      },

      executeQuickSell: (instanceIds) => {
        const state = get();
        if (instanceIds.length === 0) {
          return { soldCount: 0, creditsEarned: 0 };
        }
        const idSet = new Set(instanceIds);
        const soldItems: ItemInstance[] = [];
        const soldFromWarehouseIds: string[] = [];
        const remainingInventory: ItemInstance[] = [];
        const currentWarehouse = Array.isArray(state.pilot.warehouse)
          ? state.pilot.warehouse
          : [];
        const warehouseLocked =
          isBattleActive(state) || Boolean(state.autoRepeatSession?.active);
        const remainingWarehouse: ItemInstance[] = [];
        let creditsEarned = 0;

        for (const it of state.pilot.inventory) {
          if (
            idSet.has(it.instanceId) &&
            !it.locked &&
            !it.favorited &&
            getItemEquippedByGear(state.pilot.gears, it.instanceId) === null
          ) {
            soldItems.push(it);
            creditsEarned += getSellPrice(it);
          } else {
            remainingInventory.push(it);
          }
        }

        for (const it of currentWarehouse) {
          if (
            !warehouseLocked &&
            idSet.has(it.instanceId) &&
            !it.locked &&
            !it.favorited &&
            getItemEquippedByGear(state.pilot.gears, it.instanceId) === null
          ) {
            soldItems.push(it);
            soldFromWarehouseIds.push(it.instanceId);
            creditsEarned += getSellPrice(it);
          } else {
            remainingWarehouse.push(it);
          }
        }

        if (soldItems.length === 0) {
          return { soldCount: 0, creditsEarned: 0 };
        }

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            credits: state.pilot.credits + creditsEarned,
            inventory: remainingInventory,
            warehouse:
              soldFromWarehouseIds.length > 0
                ? remainingWarehouse
                : currentWarehouse,
          },
          quickSellUndo: {
            soldItems,
            totalCredits: creditsEarned,
            soldAt: Date.now(),
            ...(soldFromWarehouseIds.length > 0
              ? { soldFromWarehouseIds }
              : {}),
          },
          hasSaveData: true,
        });
        return { soldCount: soldItems.length, creditsEarned };
      },

      moveToWarehouse: (ids) => {
        const state = get();
        if (isBattleActive(state) || Boolean(state.autoRepeatSession?.active)) {
          return {
            moved: 0,
            skippedEquipped: 0,
            skippedProtected: 0,
            skippedFull: 0,
            reason: 'locked',
          };
        }
        const {
          pilot,
          moved,
          skippedEquipped,
          skippedProtected,
          skippedFull,
        } = moveToWarehouseEngine(
          state.pilot,
          ids,
          state.adminConfig.warehouseCapacity
        );
        if (pilot !== state.pilot) {
          set({ pilot, hasSaveData: true });
        }
        return { moved, skippedEquipped, skippedProtected, skippedFull };
      },

      setSupplyLoadout: (gearId, ids) => {
        const state = get();
        if (isBattleActive(state) || Boolean(state.autoRepeatSession?.active)) {
          return { ok: false, rejected: [], reason: 'locked' };
        }
        const gear = state.pilot.gears[gearId];
        if (!gear) {
          return { ok: false, rejected: [] };
        }
        const { gear: nextGear, rejected } = setSupplyLoadoutEngine(
          gear,
          ids,
          state.adminConfig
        );
        if (rejected.some((r) => r.reason === 'family_duplicate')) {
          return { ok: false, rejected };
        }
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [gearId]: nextGear,
            },
          },
          hasSaveData: true,
        });
        return { ok: true, rejected };
      },

      setExtenderModule: (gearId, index, instanceId) => {
        const state = get();
        if (isBattleActive(state) || Boolean(state.autoRepeatSession?.active)) {
          return {
            ok: false,
            reason: 'locked',
            reasonKey: 'extender.reason.locked',
          };
        }
        if (instanceId === null) {
          const cleared = clearModuleEngine(state.pilot, gearId, index);
          if (!cleared.ok) {
            return {
              ok: false,
              reason: 'socket_locked',
              reasonKey: 'extender.reason.socket_locked',
            };
          }
          set({ pilot: cleared.pilot, hasSaveData: true });
          return { ok: true };
        }
        const equipped = setModuleEngine(
          state.pilot,
          gearId,
          index,
          instanceId,
          state.adminConfig
        );
        if (!equipped.ok) {
          return {
            ok: false,
            reason: equipped.reason ?? 'socket_locked',
            reasonKey: equipped.reasonKey,
            ...(equipped.conflictSocket !== undefined
              ? {
                  conflictSocket: equipped.conflictSocket,
                  reasonParams: equipped.reasonParams,
                }
              : {}),
          };
        }
        set({ pilot: equipped.pilot, hasSaveData: true });
        return { ok: true };
      },

      moveToBox: (ids) => {
        const state = get();
        if (isBattleActive(state) || Boolean(state.autoRepeatSession?.active)) {
          return {
            moved: 0,
            skippedEquipped: 0,
            skippedProtected: 0,
            skippedFull: 0,
            reason: 'locked',
          };
        }
        const {
          pilot,
          moved,
          skippedEquipped,
          skippedProtected,
          skippedFull,
        } = moveToBoxEngine(
          state.pilot,
          ids,
          getBoxCapacity(state.adminConfig)
        );
        if (pilot !== state.pilot) {
          set({ pilot, hasSaveData: true });
        }
        return { moved, skippedEquipped, skippedProtected, skippedFull };
      },

      moveAllUnusedToWarehouse: () => {
        const state = get();
        if (isBattleActive(state) || Boolean(state.autoRepeatSession?.active)) {
          return {
            moved: 0,
            skippedEquipped: 0,
            skippedProtected: 0,
            skippedFull: 0,
            reason: 'locked',
          };
        }
        const {
          pilot,
          moved,
          skippedEquipped,
          skippedProtected,
          skippedFull,
        } = moveAllUnusedToWarehouseEngine(
          state.pilot,
          state.adminConfig.warehouseCapacity
        );
        if (pilot !== state.pilot) {
          set({ pilot, hasSaveData: true });
        }
        return { moved, skippedEquipped, skippedProtected, skippedFull };
      },

      undoQuickSell: () => {
        const state = get();
        const undo = state.quickSellUndo;
        if (!undo || undo.soldItems.length === 0) {
          return { ok: false, restoredCount: 0 };
        }
        const currentWarehouse = Array.isArray(state.pilot.warehouse)
          ? state.pilot.warehouse
          : [];
        const existingBoxIds = new Set(
          state.pilot.inventory.map((i) => i.instanceId)
        );
        const existingWarehouseIds = new Set(
          currentWarehouse.map((i) => i.instanceId)
        );
        const warehouseOriginSet = new Set(undo.soldFromWarehouseIds ?? []);

        const toRestoreBox: ItemInstance[] = [];
        const toRestoreWarehouse: ItemInstance[] = [];
        for (const it of undo.soldItems) {
          if (
            existingBoxIds.has(it.instanceId) ||
            existingWarehouseIds.has(it.instanceId)
          ) {
            continue;
          }
          if (warehouseOriginSet.has(it.instanceId)) {
            toRestoreWarehouse.push(it);
          } else {
            toRestoreBox.push(it);
          }
        }

        soundFx.playClick();
        set({
          pilot: {
            ...state.pilot,
            credits: Math.max(0, state.pilot.credits - undo.totalCredits),
            inventory: [...toRestoreBox, ...state.pilot.inventory],
            warehouse: [...toRestoreWarehouse, ...currentWarehouse],
          },
          quickSellUndo: null,
          hasSaveData: true,
        });
        return {
          ok: true,
          restoredCount: toRestoreBox.length + toRestoreWarehouse.length,
        };
      },

      clearQuickSellUndo: () => set({ quickSellUndo: null }),

      previewAutoEquip: (mode, targetGearId) => {
        const state = get();
        const config = sanitizeAutoEquipConfig(state.adminConfig.autoEquip);
        return buildAutoEquipPlan(state.pilot, {
          mode,
          targetGearId: targetGearId ?? state.pilot.activeGearId,
          config,
        });
      },

      applyAutoEquip: (plan) => {
        const state = get();
        if (!plan || plan.totalChangedSlots <= 0) {
          return { ok: false, changedSlotsCount: 0 };
        }
        const { pilot: nextPilot, undoSnapshot } = applyAutoEquipPlan(
          state.pilot,
          plan
        );
        soundFx.playConfirm();
        set({
          pilot: nextPilot,
          autoEquipUndo: undoSnapshot,
          hasSaveData: true,
        });
        return { ok: true, changedSlotsCount: undoSnapshot.changedSlotsCount };
      },

      undoAutoEquip: () => {
        const state = get();
        const snapshot = state.autoEquipUndo;
        if (!snapshot) {
          return { ok: false, restoredGearsCount: 0 };
        }
        const nextPilot = undoAutoEquipSnapshot(state.pilot, snapshot);
        soundFx.playClick();
        set({
          pilot: nextPilot,
          autoEquipUndo: null,
          hasSaveData: true,
        });
        return {
          ok: true,
          restoredGearsCount: Object.keys(snapshot.previousEquippedByGear).length,
        };
      },

      clearAutoEquipUndo: () => set({ autoEquipUndo: null }),

      equipItem: (instanceId) => {
        const state = get();
        const { pilot: nextPilot, validation } = equipItemOnGear(
          state.pilot,
          state.pilot.activeGearId,
          instanceId
        );
        if (validation.canEquip) {
          soundFx.playConfirm();
          set({ pilot: nextPilot, hasSaveData: true });
        }
        return validation;
      },

      unequipSlot: (slot) => {
        const state = get();
        const nextPilot = unequipSlotOnGear(
          state.pilot,
          state.pilot.activeGearId,
          slot
        );
        if (nextPilot === state.pilot) return;
        soundFx.playClick();
        set({ pilot: nextPilot, hasSaveData: true });
      },

      unequipInstanceEverywhere: (instanceId) => {
        const state = get();
        const nextPilot = unequipInstanceFromAnyGear(state.pilot, instanceId);
        if (nextPilot === state.pilot) return;
        soundFx.playClick();
        set({ pilot: nextPilot, hasSaveData: true });
      },

      buyShopItem: (instanceId) => {
        const state = get();
        const idx = state.shopStock.findIndex(
          (it) => it.instanceId === instanceId
        );
        if (idx === -1) return { ok: false };
        const listing = state.shopStock[idx];
        if (listing.soldOut) return { ok: false };
        if (state.pilot.inventory.length >= getBoxCapacity(state.adminConfig)) {
          return { ok: false };
        }
        const worldDay = Math.floor(state.pilot.worldClock.worldDay);
        const discCheck = getShoppingMonthDiscountPct(
          state.pilot,
          undefined,
          'commander_shop',
          worldDay,
          state.adminConfig
        );
        const discountedPrice = discCheck.eligible
          ? Math.max(
              0,
              listing.price - Math.round((listing.price * discCheck.discountPct) / 100)
            )
          : listing.price;
        if (state.pilot.credits < discountedPrice) return { ok: false };

        // Mark listing as SOLD OUT instead of removing so shop never appears empty/0
        const nextStock = state.shopStock.map((it, i) =>
          i === idx ? { ...it, soldOut: true } : it
        );
        const { soldOut: _ignored, ...cleanItem } = listing;
        const purchasedItem: ItemInstance = {
          ...cleanItem,
          isNew: true,
          obtainedAt: Date.now(),
        };

        let nextPilot: PilotAccount = {
          ...state.pilot,
          credits: state.pilot.credits - discountedPrice,
          inventory: [purchasedItem, ...state.pilot.inventory],
        };
        if (discCheck.eligible) {
          nextPilot = applyShoppingMonthDiscount(
            nextPilot,
            undefined,
            'commander_shop',
            listing.price,
            worldDay,
            state.adminConfig
          ).pilot;
        }

        soundFx.playConfirm();
        set({
          pilot: applyPurchaseTax(
            nextPilot,
            discountedPrice,
            'commander_shop',
            state.adminConfig
          ).pilot,
          shopStock: nextStock,
          hasSaveData: true,
        });
        return { ok: true };
      },

      buySupply: (templateId, qty) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, bought: 0, reason: 'locked' };
        }
        const safeQty = Number.isFinite(qty) ? Math.floor(qty) : 0;
        if (safeQty <= 0) {
          return { ok: false, bought: 0, reason: 'invalid_qty' };
        }

        const idx = state.supplyShopStock.findIndex(
          (it) => it.templateId === templateId
        );
        if (idx === -1) {
          return { ok: false, bought: 0, reason: 'not_in_stock' };
        }
        const listing = state.supplyShopStock[idx];
        if (listing.remaining <= 0) {
          return { ok: false, bought: 0, reason: 'sold_out' };
        }

        const tpl = getSupplyTemplateById(templateId);
        if (!tpl) {
          return { ok: false, bought: 0, reason: 'unknown_template' };
        }

        const stackCap = getSupplyStackCap(state.adminConfig);
        const owned = getSupplyStockCount(state.pilot.consumables, tpl.id);
        const room = Math.max(0, stackCap - owned);
        if (room <= 0) {
          return { ok: false, bought: 0, reason: 'stack_full' };
        }

        const bought = Math.min(safeQty, listing.remaining, room);
        const unitPrice = computeSupplyPrice(tpl, state.adminConfig);
        const totalCost = unitPrice * bought;
        if (state.pilot.credits < totalCost) {
          return { ok: false, bought: 0, reason: 'insufficient_credits' };
        }

        const nextSupplyStock = state.supplyShopStock.map((it, i) =>
          i === idx
            ? { ...it, remaining: Math.max(0, it.remaining - bought) }
            : it
        );
        const nextConsumables = addSupplyToConsumables(
          state.pilot.consumables ?? [],
          tpl.id,
          bought,
          stackCap
        );

        soundFx.playConfirm();
        set({
          pilot: applyPurchaseTax(
            {
              ...state.pilot,
              credits: state.pilot.credits - totalCost,
              consumables: nextConsumables,
            },
            totalCost,
            'commander_shop',
            state.adminConfig
          ).pilot,
          supplyShopStock: nextSupplyStock,
          hasSaveData: true,
        });
        return { ok: true, bought };
      },

      buySupplyWp: (slotId, qty) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, bought: 0, reason: 'locked' };
        }
        const safeQty = Number.isFinite(qty) ? Math.floor(qty) : 0;
        if (safeQty <= 0) {
          return { ok: false, bought: 0, reason: 'invalid_qty' };
        }

        const idx = state.supplyShopStockWp.findIndex(
          (it) => it.slotId === slotId
        );
        if (idx === -1) {
          return { ok: false, bought: 0, reason: 'not_in_stock' };
        }
        const listing = state.supplyShopStockWp[idx];
        if (listing.remaining <= 0) {
          return { ok: false, bought: 0, reason: 'sold_out' };
        }

        const tpl = getSupplyTemplateById(listing.templateId);
        if (!tpl) {
          return { ok: false, bought: 0, reason: 'unknown_template' };
        }

        const stackCap = getSupplyStackCap(state.adminConfig);
        const owned = getSupplyStockCount(state.pilot.consumables, tpl.id);
        const room = Math.max(0, stackCap - owned);
        if (room <= 0) {
          return { ok: false, bought: 0, reason: 'stack_full' };
        }

        const bought = Math.min(safeQty, listing.remaining, room);
        const unitPrice = getSupplyWpPrice(tpl, state.adminConfig);
        const totalCost = unitPrice * bought;
        if (state.pilot.warPoints < totalCost) {
          return { ok: false, bought: 0, reason: 'insufficient_wp' };
        }

        const nextWpStock = state.supplyShopStockWp.map((it, i) =>
          i === idx
            ? { ...it, remaining: Math.max(0, it.remaining - bought) }
            : it
        );
        const nextConsumables = addSupplyToConsumables(
          state.pilot.consumables ?? [],
          tpl.id,
          bought,
          stackCap
        );

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            warPoints: state.pilot.warPoints - totalCost,
            consumables: nextConsumables,
          },
          supplyShopStockWp: nextWpStock,
          hasSaveData: true,
        });
        return { ok: true, bought };
      },

      buyVoucher: (id, qty) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, bought: 0, reason: 'locked' };
        }
        const safeQty = Number.isFinite(qty) ? Math.floor(qty) : 0;
        if (safeQty <= 0) {
          return { ok: false, bought: 0, reason: 'invalid_qty' };
        }

        const idx = state.voucherShopStockWp.findIndex(
          (it) => it.voucherId === id
        );
        if (idx === -1) {
          return { ok: false, bought: 0, reason: 'not_in_stock' };
        }
        const listing = state.voucherShopStockWp[idx];
        if (listing.remaining <= 0) {
          return { ok: false, bought: 0, reason: 'sold_out' };
        }

        const def = getVoucherById(id, state.adminConfig);
        if (!def) {
          return { ok: false, bought: 0, reason: 'unknown_voucher' };
        }

        const bought = Math.min(safeQty, listing.remaining);
        const unitPrice = getVoucherPriceWp(def, state.adminConfig);
        const totalCost = unitPrice * bought;
        if ((state.pilot.warPoints ?? 0) < totalCost) {
          return { ok: false, bought: 0, reason: 'insufficient_wp' };
        }

        const nextVoucherStock = state.voucherShopStockWp.map((it, i) =>
          i === idx
            ? { ...it, remaining: Math.max(0, it.remaining - bought) }
            : it
        );
        const prevOwned = state.pilot.vouchers ?? {};
        const nextOwned = {
          ...prevOwned,
          [id]: Math.max(0, Math.floor(prevOwned[id] ?? 0)) + bought,
        };

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            warPoints: (state.pilot.warPoints ?? 0) - totalCost,
            vouchers: nextOwned,
          },
          voucherShopStockWp: nextVoucherStock,
          hasSaveData: true,
        });
        return { ok: true, bought };
      },

      buyValueCard: (cardId, qty, currency) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, bought: 0, reason: 'locked' };
        }
        const safeQty = Number.isFinite(qty) ? Math.floor(qty) : 0;
        if (safeQty <= 0) {
          return { ok: false, bought: 0, reason: 'invalid_qty' };
        }
        const cfg = sanitizeValueCardShopConfig(state.adminConfig?.valueCardShop);
        if (!cfg.enabled) {
          return { ok: false, bought: 0, reason: 'switch_off' };
        }

        const isWp = currency === 'WP';
        const shop = isWp ? 'wp' : 'credit';
        const curStock = isWp
          ? (state.valueCardStockWp ?? [])
          : (state.valueCardStockCredit ?? []);
        const idx = curStock.findIndex((it) => it.cardId === cardId);
        if (idx === -1) {
          return { ok: false, bought: 0, reason: 'not_in_stock' };
        }
        const listing = curStock[idx];
        if (listing.remaining <= 0) {
          return { ok: false, bought: 0, reason: 'sold_out' };
        }

        const info = resolveValueCardInfoById(cardId, state.adminConfig);
        if (!info) {
          return { ok: false, bought: 0, reason: 'not_in_stock' };
        }
        const shopCfg = isWp ? cfg.wpShop : cfg.creditShop;
        const kindAllowed =
          info.kind === 'exp' ? shopCfg.sellsExp : shopCfg.sellsCredit;
        if (!kindAllowed) {
          return { ok: false, bought: 0, reason: 'not_in_stock' };
        }

        const unitPrice = getValueCardPrice(
          shop,
          info.kind,
          info.tier,
          cfg,
          state.adminConfig
        );
        if (unitPrice === null || unitPrice <= 0) {
          return { ok: false, bought: 0, reason: 'not_in_stock' };
        }

        const bought = Math.min(safeQty, listing.remaining);
        const totalCost = unitPrice * bought;
        if (isWp) {
          if ((state.pilot.warPoints ?? 0) < totalCost) {
            return { ok: false, bought: 0, reason: 'insufficient_wp' };
          }
        } else if (state.pilot.credits < totalCost) {
          return { ok: false, bought: 0, reason: 'insufficient_cr' };
        }

        const nextStock = curStock.map((it, i) =>
          i === idx
            ? { ...it, remaining: Math.max(0, it.remaining - bought) }
            : it
        );
        const nextCards = addOwnedCard(state.pilot.cards, info.cardId, bought);

        soundFx.playConfirm();
        const cardBuyerPilot: PilotAccount = {
          ...state.pilot,
          ...(isWp
            ? { warPoints: (state.pilot.warPoints ?? 0) - totalCost }
            : { credits: state.pilot.credits - totalCost }),
          cards: nextCards,
        };
        set({
          pilot: isWp
            ? cardBuyerPilot
            : applyPurchaseTax(
                cardBuyerPilot,
                totalCost,
                'commander_shop',
                state.adminConfig
              ).pilot,
          ...(isWp
            ? { valueCardStockWp: nextStock }
            : { valueCardStockCredit: nextStock }),
          hasSaveData: true,
        });
        return { ok: true, bought };
      },

      buyCrateWp: (slotId, qty) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, bought: 0, cost: 0, reason: 'locked' };
        }
        const safeQty = Number.isFinite(qty) ? Math.floor(qty) : 0;
        if (safeQty <= 0) {
          return { ok: false, bought: 0, cost: 0, reason: 'invalid_qty' };
        }
        const stock = state.crateShopStockWp ?? [];
        const idx = stock.findIndex((it) => it.slotId === slotId);
        if (idx === -1) {
          return { ok: false, bought: 0, cost: 0, reason: 'not_found' };
        }
        const listing = stock[idx];
        if (listing.remaining <= 0) {
          return { ok: false, bought: 0, cost: 0, reason: 'sold_out' };
        }
        const owned = (state.pilot.consumables ?? []).reduce(
          (sum, c) =>
            c.kind === 'supply_crate'
              ? sum + Math.max(0, Math.floor(c.quantity))
              : sum,
          0
        );
        const stackCap = getSupplyStackCap(state.adminConfig);
        const room = Math.max(0, stackCap - owned);
        if (room <= 0) {
          return { ok: false, bought: 0, cost: 0, reason: 'full' };
        }
        const wanted = Math.min(safeQty, listing.remaining);
        const bought = Math.min(wanted, room);
        const cappedByStack = bought < wanted;
        const unitPrice = sanitizeCrateShopConfig(state.adminConfig?.crateShop).wp
          .price;
        const totalCost = unitPrice * bought;
        if ((state.pilot.warPoints ?? 0) < totalCost) {
          return { ok: false, bought: 0, cost: 0, reason: 'no_funds' };
        }
        const nextStock = stock.map((it, i) =>
          i === idx
            ? { ...it, remaining: Math.max(0, it.remaining - bought) }
            : it
        );
        const addRes = addSupplyCrateToConsumables(
          state.pilot.consumables ?? [],
          bought,
          stackCap
        );
        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            warPoints: (state.pilot.warPoints ?? 0) - totalCost,
            consumables: addRes.consumables,
          },
          crateShopStockWp: nextStock,
          hasSaveData: true,
        });
        return {
          ok: true,
          bought: addRes.added,
          cost: totalCost,
          cappedByStack,
        };
      },

      buySkillChestWp: (chestKind) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, cost: 0, reason: 'locked' };
        }
        const cfg = resolveCardShopConfig(state.adminConfig);
        if (!(cfg.chests?.enabled ?? true)) {
          return { ok: false, cost: 0, reason: 'disabled' };
        }
        if (!(state.cardChestStockWp ?? []).includes(chestKind)) {
          return { ok: false, cost: 0, reason: 'not_found' };
        }
        const ownedCards = state.pilot.ownedOpeningCards ?? [];
        if (
          getSkillCardChestCandidates(chestKind, ownedCards, state.adminConfig)
            .length === 0
        ) {
          return { ok: false, cost: 0, reason: 'all_owned' };
        }
        const ownedCount = getSkillCardChestOwnedCount(
          state.pilot.consumables,
          chestKind
        );
        const stackCap = getSupplyStackCap(state.adminConfig);
        if (ownedCount >= stackCap) {
          return { ok: false, cost: 0, reason: 'full' };
        }
        const cost = getSkillCardChestPriceWp(chestKind, state.adminConfig);
        if ((state.pilot.warPoints ?? 0) < cost) {
          return { ok: false, cost: 0, reason: 'no_funds' };
        }
        const nextConsumables = grantSkillCardChest(
          state.pilot.consumables ?? [],
          chestKind,
          1,
          stackCap
        );
        const nextStock = (state.cardChestStockWp ?? []).filter(
          (k) => k !== chestKind
        );
        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            warPoints: (state.pilot.warPoints ?? 0) - cost,
            consumables: nextConsumables,
          },
          cardChestStockWp: nextStock,
          hasSaveData: true,
        });
        return {
          ok: true,
          cost,
          kind:
            chestKind === 'active'
              ? 'skill_chest_active'
              : 'skill_chest_passive',
        };
      },

      buyCrateCredit: (slotId, qty) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, bought: 0, cost: 0, reason: 'locked' };
        }
        const safeQty = Number.isFinite(qty) ? Math.floor(qty) : 0;
        if (safeQty <= 0) {
          return { ok: false, bought: 0, cost: 0, reason: 'invalid_qty' };
        }
        const stock = state.crateShopStockCredit ?? [];
        const idx = stock.findIndex((it) => it.slotId === slotId);
        if (idx === -1) {
          return { ok: false, bought: 0, cost: 0, reason: 'not_found' };
        }
        const listing = stock[idx];
        if (listing.remaining <= 0) {
          return { ok: false, bought: 0, cost: 0, reason: 'sold_out' };
        }
        const owned = (state.pilot.consumables ?? []).reduce(
          (sum, c) =>
            c.kind === 'supply_crate'
              ? sum + Math.max(0, Math.floor(c.quantity))
              : sum,
          0
        );
        const stackCap = getSupplyStackCap(state.adminConfig);
        const room = Math.max(0, stackCap - owned);
        if (room <= 0) {
          return { ok: false, bought: 0, cost: 0, reason: 'full' };
        }
        const wanted = Math.min(safeQty, listing.remaining);
        const bought = Math.min(wanted, room);
        const cappedByStack = bought < wanted;
        const unitPrice = getCrateCreditPrice(state.pilot, state.adminConfig);
        const totalCost = unitPrice * bought;
        if (state.pilot.credits < totalCost) {
          return { ok: false, bought: 0, cost: 0, reason: 'no_funds' };
        }
        const nextStock = stock.map((it, i) =>
          i === idx
            ? { ...it, remaining: Math.max(0, it.remaining - bought) }
            : it
        );
        const addRes = addSupplyCrateToConsumables(
          state.pilot.consumables ?? [],
          bought,
          stackCap
        );
        soundFx.playConfirm();
        set({
          pilot: applyPurchaseTax(
            {
              ...state.pilot,
              credits: state.pilot.credits - totalCost,
              consumables: addRes.consumables,
            },
            totalCost,
            'commander_shop',
            state.adminConfig
          ).pilot,
          crateShopStockCredit: nextStock,
          hasSaveData: true,
        });
        return {
          ok: true,
          bought: addRes.added,
          cost: totalCost,
          cappedByStack,
        };
      },

      redeemVouchers: (selection) => {
        const state = get();
        const battle = state.battle;
        const summary = battle?.summary;
        if (!battle || !summary) {
          return {
            ok: false,
            reason: 'no_summary',
            creditUsed: {},
            expUsed: {},
            creditRefund: 0,
            expRefund: 0,
          };
        }
        if (summary.voucherRedeemed) {
          return {
            ok: false,
            reason: 'already_redeemed',
            creditUsed: summary.voucherCreditUsed ?? {},
            expUsed: summary.voucherExpUsed ?? {},
            creditRefund: summary.voucherCreditRefund ?? 0,
            expRefund: summary.voucherExpRefund ?? 0,
          };
        }
        if (summary.outcome !== 'defeat' && !summary.retreated) {
          return {
            ok: false,
            reason: 'not_chargeable',
            creditUsed: {},
            expUsed: {},
            creditRefund: 0,
            expRefund: 0,
          };
        }

        const { creditCharged, expCharged } = getBattleSummaryCharges(summary);
        const owned = state.pilot.vouchers ?? {};

        const clampSel = (rawSel?: Record<string, number>) => {
          const clamped: Record<string, number> = {};
          if (!rawSel) return clamped;
          for (const [id, rawQty] of Object.entries(rawSel)) {
            const avail = Math.max(0, Math.floor(Number(owned[id]) || 0));
            const req = Math.max(0, Math.floor(Number(rawQty) || 0));
            const qty = Math.min(avail, req);
            if (qty > 0) clamped[id] = qty;
          }
          return clamped;
        };

        const creditRes = applyVoucherRefund(
          clampSel(selection?.credit),
          'credit',
          creditCharged,
          state.adminConfig
        );
        const expRes = applyVoucherRefund(
          clampSel(selection?.exp),
          'exp',
          expCharged,
          state.adminConfig
        );

        const nextVouchers: Record<string, number> = {};
        for (const [id, rawQty] of Object.entries(owned)) {
          const cur = Math.max(0, Math.floor(Number(rawQty) || 0));
          const usedQty =
            (creditRes.used[id] ?? 0) + (expRes.used[id] ?? 0);
          const left = Math.max(0, cur - usedQty);
          if (left > 0) {
            nextVouchers[id] = left;
          }
        }

        const deployedGear = state.pilot.gears[summary.deployedGearId];
        const maxAllowedExp =
          summary.expBeforePenalty !== undefined
            ? summary.expBeforePenalty
            : (deployedGear?.exp ?? 0) + expCharged;
        const nextGearExp = deployedGear
          ? Math.min(maxAllowedExp, deployedGear.exp + expRes.refund)
          : 0;

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            credits: state.pilot.credits + creditRes.refund,
            vouchers: nextVouchers,
            gears: deployedGear
              ? {
                  ...state.pilot.gears,
                  [summary.deployedGearId]: {
                    ...deployedGear,
                    exp: nextGearExp,
                  },
                }
              : state.pilot.gears,
          },
          battle: {
            ...battle,
            summary: {
              ...summary,
              voucherRedeemed: true,
              voucherCreditUsed: creditRes.used,
              voucherExpUsed: expRes.used,
              voucherCreditRefund: creditRes.refund,
              voucherExpRefund: expRes.refund,
            },
          },
          hasSaveData: true,
        });

        return {
          ok: true,
          creditUsed: creditRes.used,
          expUsed: expRes.used,
          creditRefund: creditRes.refund,
          expRefund: expRes.refund,
        };
      },

      redeemCard: (cardId, qty = 1) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, reason: 'busy' };
        }
        const def = getCardDef(cardId);
        if (!def) {
          return { ok: false, reason: 'not_found' };
        }
        const currentCards = sanitizeOwnedCards(state.pilot.cards);
        const ownedQty = currentCards[def.id] ?? 0;
        if (ownedQty <= 0) {
          return { ok: false, reason: 'not_found' };
        }
        const reqQty = Math.floor(Number(qty));
        if (!Number.isFinite(reqQty) || reqQty <= 0) {
          return { ok: false, reason: 'invalid_qty' };
        }
        const useQty = Math.min(ownedQty, reqQty);

        if (def.kind === 'credit') {
          const remaining = ownedQty - useQty;
          const nextCards = { ...currentCards };
          if (remaining > 0) {
            nextCards[def.id] = remaining;
          } else {
            delete nextCards[def.id];
          }
          const creditGain = useQty * def.value;
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              credits: state.pilot.credits + creditGain,
              cards: nextCards,
            },
            hasSaveData: true,
          });
          return {
            ok: true,
            kind: 'credit',
            credit: creditGain,
            cardsUsed: useQty,
          };
        }

        if (def.kind === 'wp') {
          const remaining = ownedQty - useQty;
          const nextCards = { ...currentCards };
          if (remaining > 0) {
            nextCards[def.id] = remaining;
          } else {
            delete nextCards[def.id];
          }
          const wpGain = useQty * def.value;
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              warPoints: (state.pilot.warPoints ?? 0) + wpGain,
              cards: nextCards,
            },
            hasSaveData: true,
          });
          return {
            ok: true,
            kind: 'wp',
            wp: wpGain,
            cardsUsed: useQty,
          };
        }

        const activeGearId = state.pilot.activeGearId;
        const activeGear = state.pilot.gears[activeGearId];
        if (!activeGear || !activeGear.owned) {
          return { ok: false, reason: 'not_found' };
        }
        const maxLevel = getMaxLevel();
        if (activeGear.level >= maxLevel) {
          return {
            ok: false,
            reason: 'max_level',
            kind: 'exp',
            exp: 0,
            appliedExp: 0,
            wastedExp: 0,
            cardsUsed: 0,
            gearId: activeGearId,
            previousLevel: activeGear.level,
            newLevel: activeGear.level,
            levelsGained: 0,
          };
        }

        const levelRes = applyExpCardBatchToGear(
          activeGear,
          def.value,
          useQty,
          state.adminConfig
        );
        const cardsUsed = levelRes.cardsUsed;
        if (cardsUsed <= 0) {
          return {
            ok: false,
            reason: 'max_level',
            kind: 'exp',
            exp: 0,
            appliedExp: 0,
            wastedExp: 0,
            cardsUsed: 0,
            gearId: activeGearId,
            previousLevel: activeGear.level,
            newLevel: activeGear.level,
            levelsGained: 0,
          };
        }

        const remaining = ownedQty - cardsUsed;
        const nextCards = { ...currentCards };
        if (remaining > 0) {
          nextCards[def.id] = remaining;
        } else {
          delete nextCards[def.id];
        }

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [activeGearId]: levelRes.updatedGear,
            },
            cards: nextCards,
          },
          hasSaveData: true,
        });
        return {
          ok: true,
          kind: 'exp',
          exp: levelRes.appliedExp,
          appliedExp: levelRes.appliedExp,
          wastedExp: levelRes.wastedExp,
          cardsUsed,
          gearId: activeGearId,
          previousLevel: levelRes.previousLevel,
          newLevel: levelRes.newLevel,
          levelsGained: levelRes.levelsGained,
        };
      },

      redeemMedal: (medalId, qty = 1) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, reason: 'busy' };
        }
        const parsed = parseMedalId(medalId);
        if (!parsed) {
          return { ok: false, reason: 'not_found' };
        }
        const currentMedals = sanitizePilotMedals(state.pilot.medals);
        const ownedQty = currentMedals[parsed.id] ?? 0;
        if (ownedQty <= 0) {
          return { ok: false, reason: 'not_found' };
        }
        const reqQty = Math.floor(Number(qty));
        if (!Number.isFinite(reqQty) || reqQty <= 0) {
          return { ok: false, reason: 'invalid_qty' };
        }
        const useQty = Math.min(ownedQty, reqQty);
        const remaining = ownedQty - useQty;
        const nextMedals = { ...currentMedals };
        if (remaining > 0) {
          nextMedals[parsed.id] = remaining;
        } else {
          delete nextMedals[parsed.id];
        }
        const wpPerMedal = getMedalWpValue(parsed.tier, state.adminConfig);
        const wpGained = useQty * wpPerMedal;
        const newWarPoints = state.pilot.warPoints + wpGained;
        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            warPoints: newWarPoints,
            medals: nextMedals,
          },
          hasSaveData: true,
        });
        return {
          ok: true,
          medalId: parsed.id,
          tier: parsed.tier,
          qtyUsed: useQty,
          wpGained,
          newWarPoints,
        };
      },

      refreshSupplyShop: () => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, reason: 'locked' };
        }
        const used = sanitizeSupplyShopRefresh(state.supplyShopRefresh).used;
        const maxRefreshes = sanitizeSupplyShopMaxRefreshes(
          state.adminConfig?.supplyShopMaxRefreshes
        );
        if (used >= maxRefreshes) {
          return {
            ok: false,
            reason: 'limit',
            battlesLeft: Math.max(0, state.battlesUntilRestock),
          };
        }
        const baseCost = sanitizeSupplyShopRefreshBaseCost(
          state.adminConfig?.supplyShopRefreshBaseCost
        );
        const cost = used * baseCost;
        if (state.pilot.credits < cost) {
          return { ok: false, reason: 'credits', cost };
        }

        const maxLevel = getMaxGearLevel(state.pilot);
        const nextCreditStock = generateSupplyShopStock(
          maxLevel,
          state.adminConfig,
          SUPPLY_TEMPLATES
        );
        const nextWpStock = generateSupplyShopStockWp(
          maxLevel,
          state.adminConfig,
          nextCreditStock.length,
          SUPPLY_TEMPLATES
        );
        const nextVoucherStockWp = rollVoucherShopStockWp(state.adminConfig);
        const nextValueCardStockCredit = rollValueCardStock(
          'credit',
          state.adminConfig,
          state.adminConfig
        );
        const nextValueCardStockWp = rollValueCardStock(
          'wp',
          state.adminConfig,
          state.adminConfig
        );
        const nextCardStocks = rollCardShopStocks(
          state.pilot.ownedOpeningCards,
          state.adminConfig
        );
        const nextCrateCreditStock = rollCrateShopStockCredit(state.adminConfig);
        const nextCrateWpStock = rollCrateShopStockWp(state.adminConfig);

        soundFx.playClick();
        set({
          pilot: applyPurchaseTax(
            {
              ...state.pilot,
              credits: state.pilot.credits - cost,
            },
            cost,
            'commander_shop',
            state.adminConfig
          ).pilot,
          supplyShopStock: nextCreditStock,
          supplyShopStockWp: nextWpStock,
          voucherShopStockWp: nextVoucherStockWp,
          valueCardStockCredit: nextValueCardStockCredit,
          valueCardStockWp: nextValueCardStockWp,
          cardShopStockWp: nextCardStocks.cardShopStockWp,
          cardChestStockWp: nextCardStocks.cardChestStockWp,
          crateShopStockWp: nextCrateWpStock,
          crateShopStockCredit: nextCrateCreditStock,
          supplyShopRefresh: { used: used + 1 },
          hasSaveData: true,
        });
        return { ok: true, cost };
      },

      refreshShopStock: () => {
        const state = get();
        const cost = SHOP_STOCK_CONFIG.refreshCostCredits;
        if (state.pilot.credits < cost) {
          return { ok: false, cost };
        }
        const activeGear = state.pilot.gears[state.pilot.activeGearId];
        soundFx.playClick();
        set({
          pilot: applyPurchaseTax(
            {
              ...state.pilot,
              credits: state.pilot.credits - cost,
            },
            cost,
            'commander_shop',
            state.adminConfig
          ).pilot,
          shopStock: generateCategorizedShopStock(
            activeGear.level,
            buildShopOptionsFromState(state.pilot, state.adminConfig)
          ),
          blackMarketOffer: rollBlackMarketMedalOffer(state.adminConfig),
          battlesUntilRestock: SHOP_STOCK_CONFIG.restockEveryNBattles,
          hasSaveData: true,
        });
        return { ok: true, cost };
      },

      buyBlackMarketOffer: () => {
        const state = get();
        const offer = state.blackMarketOffer;
        if (!offer) return { ok: false, reason: 'not_found' };
        if (offer.soldOut) return { ok: false, reason: 'sold_out' };
        if (state.pilot.credits < offer.creditPrice) {
          return { ok: false, reason: 'insufficient_credits' };
        }
        const nextMedals = grantMedalsToMap(state.pilot.medals, {
          [offer.medalId]: 1,
        });
        soundFx.playConfirm();
        set({
          pilot: applyPurchaseTax(
            {
              ...state.pilot,
              credits: state.pilot.credits - offer.creditPrice,
              medals: nextMedals,
            },
            offer.creditPrice,
            'commander_shop',
            state.adminConfig
          ).pilot,
          blackMarketOffer: { ...offer, soldOut: true },
          hasSaveData: true,
        });
        return {
          ok: true,
          creditCost: offer.creditPrice,
          medalId: offer.medalId,
        };
      },

      buyWpMarketOffer: (offerId) => {
        const state = get();
        const idx = state.wpMarketOffers.findIndex((o) => o.id === offerId);
        if (idx === -1) return { ok: false, reason: 'not_found' };
        const offer = state.wpMarketOffers[idx];
        if (offer.soldOut) return { ok: false, reason: 'sold_out' };
        if (state.pilot.warPoints < offer.wpCost) {
          return { ok: false, reason: 'insufficient_wp' };
        }

        if (offer.kind === 'mystery_box' && offer.boxRowId) {
          const prevStock =
            typeof offer.stock === 'number' && Number.isFinite(offer.stock)
              ? Math.max(1, Math.floor(offer.stock))
              : 1;
          const nextStock = prevStock - 1;
          const boxOffers = state.wpMarketOffers.map((o, i) =>
            i === idx
              ? {
                  ...o,
                  stock: nextStock,
                  soldOut: nextStock <= 0,
                }
              : o
          );
          const grantRes = grantMysteryBox(
            state.pilot.consumables ?? [],
            offer.boxRowId,
            1
          );
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              warPoints: state.pilot.warPoints - offer.wpCost,
              consumables: grantRes.consumables,
            },
            wpMarketOffers: boxOffers,
            hasSaveData: true,
          });
          return { ok: true };
        }

        const nextOffers = state.wpMarketOffers.map((o, i) =>
          i === idx ? { ...o, soldOut: true } : o
        );

        if (offer.kind === 'buff_card' || offer.kind === 'exp_boost') {
          const targetCardId =
            offer.cardId ?? getBuffCardId('exp', 0);
          const pilotWithCard = grantBuffCardToPilot(
            state.pilot,
            targetCardId,
            1
          );
          soundFx.playConfirm();
          set({
            pilot: {
              ...pilotWithCard,
              warPoints: state.pilot.warPoints - offer.wpCost,
            },
            wpMarketOffers: nextOffers,
            hasSaveData: true,
          });
          return { ok: true };
        }

        const existingConsumables = [...(state.pilot.consumables ?? [])];
        // Stack identical consumables when possible
        const matchIdx = existingConsumables.findIndex(
          (c) =>
            c.kind === offer.kind &&
            c.slot === offer.slot &&
            c.minRarity === offer.minRarity &&
            c.bonusPct === offer.bonusPct &&
            c.battlesCount === offer.battlesCount
        );
        if (matchIdx >= 0) {
          existingConsumables[matchIdx] = {
            ...existingConsumables[matchIdx],
            quantity: existingConsumables[matchIdx].quantity + 1,
          };
        } else {
          existingConsumables.push({
            id: `cons_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5).toString(36)}`,
            kind: offer.kind,
            quantity: 1,
            slot: offer.slot,
            minRarity: offer.minRarity,
            bonusPct: offer.bonusPct,
            battlesCount: offer.battlesCount,
          });
        }

        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            warPoints: state.pilot.warPoints - offer.wpCost,
            consumables: existingConsumables,
          },
          wpMarketOffers: nextOffers,
          hasSaveData: true,
        });
        return { ok: true };
      },

      refreshWpMarket: (rng = Math.random) => {
        const state = get();
        const info = getWpShopRefreshInfo(
          state.pilot.wpShopRefreshCount,
          state.adminConfig?.wpRefresh
        );
        if (info.exhausted) {
          return {
            ok: false,
            cost: info.cost,
            reason: 'exhausted',
            used: info.used,
            max: info.max,
          };
        }
        if ((state.pilot.warPoints ?? 0) < info.cost) {
          return {
            ok: false,
            cost: info.cost,
            reason: 'insufficient_wp',
            used: info.used,
            max: info.max,
          };
        }
        soundFx.playClick();
        const nextUsed = info.used + 1;
        const pilotAfterCost: PilotAccount = {
          ...state.pilot,
          warPoints: state.pilot.warPoints - info.cost,
          wpShopRefreshCount: nextUsed,
        };
        const stockRes = stepPremiumStockOnWpRefresh(
          pilotAfterCost,
          state.adminConfig,
          undefined,
          rng
        );
        set({
          pilot: stockRes.pilot,
          wpMarketOffers: generateWpMarketOffers({
            shipyardBonus: hasOperationalShipyard(state.pilot),
            adminConfig: state.adminConfig,
          }),
          hasSaveData: true,
        });
        return {
          ok: true,
          cost: info.cost,
          used: nextUsed,
          max: info.max,
        };
      },

      useRookieBoostCard: (gearId) => {
        const state = get();
        const res = applyRookieBoostCard(
          state.pilot,
          state.adminConfig,
          undefined,
          gearId
        );
        if (!res.ok) {
          return {
            ok: false,
            reason: res.reason,
            fromLevel: res.fromLevel,
            toLevel: res.toLevel,
          };
        }
        soundFx.playConfirm();
        if (res.logLine) {
          console.info(res.logLine);
        }
        set({
          pilot: res.pilot,
          hasSaveData: true,
        });
        return {
          ok: true,
          fromLevel: res.fromLevel,
          toLevel: res.toLevel,
        };
      },

      buyPremiumRookieCard: () => {
        const state = get();
        const res = buyPremiumRookieCardFromPilot(
          state.pilot,
          state.adminConfig
        );
        if (!res.ok) {
          return { ok: false, reason: res.reason };
        }
        soundFx.playConfirm();
        set({
          pilot: res.pilot,
          hasSaveData: true,
        });
        return { ok: true };
      },

      clearRookieBoostUnlockPrompt: () => {
        const state = get();
        const curState = state.pilot.rookieBoostState;
        if (!curState?.pendingUnlockPrompt) return;
        const { pendingUnlockPrompt: _cleared, ...restState } = curState;
        const nextState =
          Object.keys(restState).length > 0 ? restState : undefined;
        const { rookieBoostState: _old, ...pilotBase } = state.pilot;
        set({
          pilot: {
            ...pilotBase,
            ...(nextState ? { rookieBoostState: nextState } : {}),
          },
          hasSaveData: true,
        });
      },

      useBuffCard: (cardId, opts) => {
        const state = get();
        const res = useBuffCardEngine(
          state.pilot,
          cardId,
          state.adminConfig,
          {
            confirmReplace: opts?.confirmReplace,
            isBattleActive: isBattleActive(state),
            isAutoRepeatActive: Boolean(state.autoRepeatSession?.active),
          }
        );
        if (!res.ok) return res;
        soundFx.playConfirm();
        set({
          pilot: res.pilot,
          hasSaveData: true,
        });
        return res;
      },

      useConsumable: (consumableId) => {
        const state = get();
        const consumables = state.pilot.consumables ?? [];
        const idx = consumables.findIndex((c) => c.id === consumableId);
        if (idx === -1 || consumables[idx].quantity <= 0) {
          return { ok: false };
        }
        const entry = consumables[idx];
        const nextConsumables = consumables
          .map((c, i) =>
            i === idx ? { ...c, quantity: c.quantity - 1 } : c
          )
          .filter((c) => c.quantity > 0);

        const activeGear = state.pilot.gears[state.pilot.activeGearId];

        if (entry.kind === 'equipment_crate') {
          const maxTier =
            activeGear.level >= 9
              ? 4
              : activeGear.level >= 6
              ? 3
              : activeGear.level >= 3
              ? 2
              : 1;
          const openedItem = generateItemInstance({
            slot: entry.slot ?? 'main_weapon',
            tier: maxTier,
            rarity: entry.minRarity ?? 'rare',
            requiredLevel: Math.max(1, activeGear.level),
            isNew: true,
          });
          soundFx.playVictory();
          set({
            pilot: {
              ...state.pilot,
              consumables: nextConsumables,
              inventory: [openedItem, ...state.pilot.inventory],
            },
            hasSaveData: true,
          });
          return { ok: true, openedItem, kind: entry.kind };
        }

        if (entry.kind === 'enchant_stone') {
          const bonus =
            entry.bonusPct ?? SHOP_STOCK_CONFIG.wpOffers.enchantStone.bonusPct;
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              consumables: nextConsumables,
              activeEnchantBonusPct: Math.min(
                50,
                (state.pilot.activeEnchantBonusPct ?? 0) + bonus
              ),
            },
            hasSaveData: true,
          });
          return { ok: true, kind: entry.kind };
        }

        if (entry.kind === 'respec_token') {
          const resetGear = resetGearStatAllocations(activeGear);
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              consumables: nextConsumables,
              gears: {
                ...state.pilot.gears,
                [state.pilot.activeGearId]: resetGear,
              },
            },
            hasSaveData: true,
          });
          return { ok: true, kind: entry.kind };
        }

        if (entry.kind === 'exp_boost') {
          const cardId = getBuffCardId('exp', 0);
          const pilotWithCard = grantBuffCardToPilot(
            { ...state.pilot, consumables: nextConsumables },
            cardId,
            1
          );
          const useRes = useBuffCardEngine(
            pilotWithCard,
            cardId,
            state.adminConfig,
            {
              isBattleActive: isBattleActive(state),
              isAutoRepeatActive: Boolean(state.autoRepeatSession?.active),
            }
          );
          if (!useRes.ok) {
            if (useRes.reason === 'busy') {
              return { ok: false };
            }
            // Move into buffCards stock so user can confirm replace or wait for stack room
            soundFx.playConfirm();
            set({
              pilot: pilotWithCard,
              hasSaveData: true,
            });
            return { ok: true, kind: entry.kind };
          }
          soundFx.playConfirm();
          set({
            pilot: useRes.pilot,
            hasSaveData: true,
          });
          return { ok: true, kind: entry.kind };
        }

        if (entry.kind === 'supply_crate') {
          const rewardsCfg = sanitizeSupplyRewardsConfig(
            state.adminConfig.supplyRewards
          );
          const maxGearLevel = getPilotMaxGearLevel(state.pilot);
          const rolledList = rollSupplyCrateContents(
            maxGearLevel,
            {
              ...rewardsCfg.crate,
              minTier: rewardsCfg.minTier,
              maxTier: rewardsCfg.maxTier,
            },
            Math.random
          );
          let workingConsumables = nextConsumables;
          const openedSupplies: Array<{
            templateId: string;
            qty: number;
            lost?: number;
          }> = [];
          for (const item of rolledList) {
            const addRes = addSupplyWithOverflow(
              workingConsumables,
              item.templateId,
              item.qty,
              getSupplyStackCap(state.adminConfig)
            );
            workingConsumables = addRes.consumables;
            openedSupplies.push({
              templateId: item.templateId,
              qty: addRes.added,
              ...(addRes.lost > 0 ? { lost: addRes.lost } : {}),
            });
          }
          soundFx.playVictory();
          set({
            pilot: {
              ...state.pilot,
              consumables: workingConsumables,
            },
            hasSaveData: true,
          });
          return { ok: true, kind: entry.kind, openedSupplies };
        }

        if (
          entry.kind === 'skill_chest_active' ||
          entry.kind === 'skill_chest_passive'
        ) {
          const chestKind = getChestKindFromConsumable(entry.kind)!;
          const ownedOpeningCards = state.pilot.ownedOpeningCards ?? [];
          const openedCardId = rollSkillCardFromChest(
            chestKind,
            ownedOpeningCards,
            state.adminConfig,
            Math.random
          );
          if (!openedCardId) {
            return { ok: false, kind: entry.kind, reason: 'all_owned' };
          }
          const nextOwnedCards = [...ownedOpeningCards, openedCardId];
          soundFx.playVictory();
          set({
            pilot: {
              ...state.pilot,
              ownedOpeningCards: nextOwnedCards,
              consumables: nextConsumables,
            },
            cardShopStockWp: sanitizeCardShopStock(
              state.cardShopStockWp,
              nextOwnedCards,
              state.adminConfig
            ),
            cardChestStockWp: sanitizeCardChestStock(
              state.cardChestStockWp,
              nextOwnedCards,
              state.adminConfig
            ),
            hasSaveData: true,
          });
          return { ok: true, kind: entry.kind, openedCardId };
        }

        if (entry.kind === 'mystery_box') {
          const openRes = get().openMysteryBox(entry.id, 1);
          if (!openRes.ok) {
            return {
              ok: false,
              kind: entry.kind,
              reason:
                openRes.reason === 'invalid_count' ? 'not_found' : openRes.reason,
              message: openRes.message,
            };
          }
          return { ok: true, kind: entry.kind };
        }

        return { ok: false };
      },

      openMysteryBox: (consumableId, count = 1, targetSectorId = null) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return {
            ok: false,
            reason: 'busy',
            opened: 0,
            jackpotCount: 0,
            soldForCredit: 0,
            items: [],
          };
        }

        const consumables = state.pilot.consumables ?? [];
        const idx = consumables.findIndex(
          (c) =>
            c.kind === 'mystery_box' &&
            (c.id === consumableId || c.templateId === consumableId)
        );
        if (idx === -1 || consumables[idx].quantity <= 0) {
          return {
            ok: false,
            reason: 'not_found',
            opened: 0,
            jackpotCount: 0,
            soldForCredit: 0,
            items: [],
          };
        }

        const entry = consumables[idx];
        const rowId = entry.templateId?.trim() ?? '';
        const boxCfg = sanitizeMysteryBoxesConfig(state.adminConfig.mysteryBoxes);
        const check = canOpenMysteryBoxRow(rowId, boxCfg, state.adminConfig);
        if (!check.ok) {
          return {
            ok: false,
            reason: check.reason,
            message: check.message,
            rowId,
            opened: 0,
            jackpotCount: 0,
            soldForCredit: 0,
            items: [],
          };
        }

        const openCount =
          count === 'all'
            ? entry.quantity
            : Math.max(0, Math.min(entry.quantity, Math.floor(Number(count))));
        if (!Number.isFinite(openCount) || openCount <= 0) {
          return {
            ok: false,
            reason: 'invalid_count',
            rowId,
            opened: 0,
            jackpotCount: 0,
            soldForCredit: 0,
            items: [],
          };
        }

        const remainingConsumables = consumables
          .map((c, i) =>
            i === idx ? { ...c, quantity: c.quantity - openCount } : c
          )
          .filter((c) => c.quantity > 0);

        let workingPilot: PilotAccount = {
          ...state.pilot,
          consumables: remainingConsumables,
        };
        let opened = 0;
        let jackpotCount = 0;
        let soldForCredit = 0;
        const merged = new Map<
          string,
          {
            itemKind: MysteryBoxRollItemKind;
            itemId: string;
            family: string;
            tier: number;
            qty: number;
            rolledQty: number;
            lostQty: number;
            jackpotHits: number;
            instanceIds?: string[];
            nanoBaseId?: string;
            nanoSold?: number;
            nanoSoldCr?: number;
          }
        >();

        for (let i = 0; i < openCount; i++) {
          const roll = rollMysteryBox(
            rowId,
            boxCfg,
            Math.random,
            state.adminConfig
          );
          if (!roll) break;
          const applied = applyMysteryBoxRoll(
            workingPilot,
            roll,
            boxCfg,
            state.adminConfig,
            Math.random,
            targetSectorId
          );
          workingPilot = applied.pilot;
          opened += 1;
          if (roll.jackpot) jackpotCount += 1;
          soldForCredit += applied.soldForCredit;

          const key = `${applied.granted.itemKind}:${applied.granted.itemId}`;
          const prev = merged.get(key);
          if (prev) {
            prev.qty += applied.granted.qty;
            prev.rolledQty += applied.granted.rolledQty;
            prev.lostQty += applied.granted.lostQty;
            if (roll.jackpot) prev.jackpotHits += 1;
            if (applied.granted.nanoBaseId) {
              prev.nanoBaseId = applied.granted.nanoBaseId;
            }
            if (applied.granted.nanoSold) {
              prev.nanoSold = (prev.nanoSold ?? 0) + applied.granted.nanoSold;
            }
            if (applied.granted.nanoSoldCr) {
              prev.nanoSoldCr = (prev.nanoSoldCr ?? 0) + applied.granted.nanoSoldCr;
            }
            if (applied.granted.instanceIds?.length) {
              prev.instanceIds = [
                ...(prev.instanceIds ?? []),
                ...applied.granted.instanceIds,
              ];
            }
          } else {
            merged.set(key, {
              itemKind: applied.granted.itemKind,
              itemId: applied.granted.itemId,
              family: applied.granted.family,
              tier: applied.granted.tier,
              qty: applied.granted.qty,
              rolledQty: applied.granted.rolledQty,
              lostQty: applied.granted.lostQty,
              jackpotHits: roll.jackpot ? 1 : 0,
              ...(applied.granted.nanoBaseId
                ? { nanoBaseId: applied.granted.nanoBaseId }
                : {}),
              ...(applied.granted.nanoSold
                ? { nanoSold: applied.granted.nanoSold }
                : {}),
              ...(applied.granted.nanoSoldCr
                ? { nanoSoldCr: applied.granted.nanoSoldCr }
                : {}),
              ...(applied.granted.instanceIds?.length
                ? { instanceIds: [...applied.granted.instanceIds] }
                : {}),
            });
          }
        }

        if (opened === 0) {
          return {
            ok: false,
            reason: 'not_found',
            rowId,
            opened: 0,
            jackpotCount: 0,
            soldForCredit: 0,
            items: [],
          };
        }

        if (jackpotCount > 0) {
          soundFx.playVictory();
        } else {
          soundFx.playConfirm();
        }

        set({
          pilot: workingPilot,
          hasSaveData: true,
        });

        return {
          ok: true,
          rowId,
          opened,
          jackpotCount,
          soldForCredit,
          items: Array.from(merged.values()),
        };
      },

      sellItem: (instanceId) => {
        const state = get();
        if (getItemEquippedByGear(state.pilot.gears, instanceId) !== null) {
          return { ok: false, creditsEarned: 0 };
        }
        const idx = state.pilot.inventory.findIndex(
          (i) => i.instanceId === instanceId
        );
        if (idx === -1) return { ok: false, creditsEarned: 0 };

        const inst = state.pilot.inventory[idx];
        if (inst.locked) {
          return { ok: false, creditsEarned: 0 };
        }
        const sellValue = getSellPrice(inst);
        const nextInventory = [...state.pilot.inventory];
        nextInventory.splice(idx, 1);

        soundFx.playClick();
        set({
          pilot: {
            ...state.pilot,
            credits: state.pilot.credits + sellValue,
            inventory: nextInventory,
          },
          hasSaveData: true,
        });
        return { ok: true, creditsEarned: sellValue };
      },

      sellSupply: (templateId, qty) => {
        const state = get();
        if (isBattleActive(state) || state.autoRepeatSession?.active) {
          return { ok: false, sold: 0, creditsEarned: 0 };
        }
        const safeQty = Number.isFinite(qty) ? Math.floor(qty) : 0;
        if (safeQty <= 0) {
          return { ok: false, sold: 0, creditsEarned: 0 };
        }

        const tpl = getSupplyTemplateById(templateId);
        if (!tpl) {
          return { ok: false, sold: 0, creditsEarned: 0 };
        }

        const owned = getSupplyStockCount(state.pilot.consumables, tpl.id);
        if (owned <= 0) {
          return { ok: false, sold: 0, creditsEarned: 0 };
        }

        const sold = Math.min(safeQty, owned);
        const unitCredit = Math.round(
          computeSupplyPrice(tpl, state.adminConfig) * SHOP_CONFIG.sellPriceRatio
        );
        const creditsEarned = unitCredit * sold;

        let remainingToRemove = sold;
        const nextConsumables = (state.pilot.consumables ?? [])
          .map((c) => {
            if (
              remainingToRemove > 0 &&
              c.kind === 'battle_supply' &&
              c.templateId === tpl.id
            ) {
              const take = Math.min(c.quantity, remainingToRemove);
              remainingToRemove -= take;
              return { ...c, quantity: c.quantity - take };
            }
            return c;
          })
          .filter((c) => c.quantity > 0);

        soundFx.playClick();
        set({
          pilot: {
            ...state.pilot,
            credits: state.pilot.credits + creditsEarned,
            consumables: nextConsumables,
          },
          hasSaveData: true,
        });
        return { ok: true, sold, creditsEarned };
      },

      enchantEquippedSlot: (slot) => {
        const state = get();
        const activeGear = state.pilot.gears[state.pilot.activeGearId];
        const instanceId = activeGear.equipped[slot];
        if (!instanceId) return null;

        const invIdx = state.pilot.inventory.findIndex(
          (it) => it.instanceId === instanceId
        );
        if (invIdx === -1) return null;

        const instance = state.pilot.inventory[invIdx];
        const bonusPct = state.pilot.activeEnchantBonusPct ?? 0;
        const { result, updatedInstance, remainingCredits } =
          resolveEnchantAttempt(
            instance,
            state.pilot.credits,
            Math.random,
            bonusPct
          );

        if (!result.attempted) {
          return result;
        }

        if (result.success) {
          soundFx.playVictory();
        } else {
          soundFx.playEvade();
        }

        const nextInventory = [...state.pilot.inventory];
        nextInventory[invIdx] = updatedInstance;

        set({
          pilot: {
            ...state.pilot,
            credits: remainingCredits,
            inventory: nextInventory,
            activeEnchantBonusPct: 0,
          },
          hasSaveData: true,
        });

        return result;
      },

      startBattle: (sectorId, opts) => {
        const state = get();
        if (isBattleActive(state)) return;
        launchBattleForSector(state, set, sectorId, opts);
      },

      reloadBattle: (sectorId, opts) => {
        launchBattleForSector(get(), set, sectorId, opts);
      },

      startAutoRun: (missionRef, opts) => {
        const state = get();
        const res = startAutoMissionRun(
          state.pilot,
          missionRef,
          state.adminConfig,
          Math.random,
          opts?.cmdrPick !== undefined
            ? { cmdrPick: opts.cmdrPick }
            : undefined
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      startAutoRunsEverywhere: (kinds) => {
        const state = get();
        const { pilot, ...summary } = autoDeployAll(
          state.pilot,
          kinds,
          state.adminConfig
        );
        if (pilot !== state.pilot) set({ pilot, hasSaveData: true });
        return summary;
      },

      setBaseTax: (sectorId, group, rate) => {
        const state = get();
        const res = applySetBaseTax(
          state.pilot,
          sectorId,
          group,
          rate,
          state.adminConfig.baseLife
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      setBaseTaxAuto: (sectorId, group) => {
        const state = get();
        const res = applySetBaseTaxAuto(
          state.pilot,
          sectorId,
          group,
          state.adminConfig.baseLife
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      setBaseWelfare: (sectorId, pct) => {
        const state = get();
        const res = applySetBaseWelfare(
          state.pilot,
          sectorId,
          pct,
          state.adminConfig.baseLife
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      setBaseWelfareAuto: (sectorId) => {
        const state = get();
        const res = applySetBaseWelfareAuto(
          state.pilot,
          sectorId,
          state.adminConfig.baseLife
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      exchangeBaseMarket: (sectorId, from, to, amount) => {
        const state = get();
        const worldDay = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const daysPerMonth = Math.max(
          1,
          Math.floor(state.adminConfig.worldTime?.daysPerMonth ?? 30)
        );
        const month = Math.floor(worldDay / daysPerMonth) + 1;
        const node = getMapNodeById(sectorId);
        const res = applyExchangeAtMarket(
          state.pilot,
          sectorId,
          from,
          to,
          amount,
          'chi_huy',
          state.adminConfig,
          {
            worldDay,
            month,
            baseType: node?.baseType,
          }
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      setRefugeePolicy: (sectorId, value) => {
        const state = get();
        const nextPilot = applySetRefugeePolicy(
          state.pilot,
          sectorId,
          value,
          state.adminConfig.baseLife
        );
        if (nextPilot !== state.pilot) {
          set({ pilot: nextPilot, hasSaveData: true });
        }
      },

      setRefugeePolicyAuto: (sectorId) => {
        const state = get();
        const nextPilot = applySetRefugeePolicyAuto(
          state.pilot,
          sectorId,
          state.adminConfig.baseLife
        );
        if (nextPilot !== state.pilot) {
          set({ pilot: nextPilot, hasSaveData: true });
        }
      },

      setCampShare: (sectorId, pct) => {
        const state = get();
        const nextPilot = applySetCampShare(state.pilot, sectorId, pct);
        if (nextPilot !== state.pilot) {
          set({ pilot: nextPilot, hasSaveData: true });
        }
      },

      transferSocialToBaseFund: (sectorId, amount) => {
        const state = get();
        const res = applyTransferSocialToBaseFund(state.pilot, sectorId, amount, {
          actor: 'commander',
          rawCfg: state.adminConfig.baseLife,
        });
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      startSocialFundCampaign: (sectorId, purpose) => {
        const state = get();
        const res = applyStartSocialFundCampaign(
          state.pilot,
          sectorId,
          purpose,
          'commander',
          {
            rawCfg: state.adminConfig.baseLife,
            worldTimeCfg: state.adminConfig.worldTime,
          }
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      launchCruiseMissile: (fromSectorId, targetSectorId) => {
        const state = get();
        const currentDay = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const res = applyFireCruiseMissile(
          state.pilot,
          fromSectorId,
          targetSectorId,
          currentDay,
          state.adminConfig,
          { requireAllied: true }
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      createRelocationOrder: (from, to, fleets, days) => {
        const state = get();
        const currentDay = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const res = applyCreateRelocationOrder(
          state.pilot,
          from,
          to,
          currentDay,
          state.adminConfig,
          {
            fleets,
            days,
            by: 'chi_huy',
          }
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      cancelRelocationOrder: (id) => {
        const state = get();
        const currentDay = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const nextPilot = applyCancelRelocationOrder(
          state.pilot,
          id,
          currentDay
        );
        if (nextPilot !== state.pilot) {
          set({ pilot: nextPilot, hasSaveData: true });
        }
      },

      setMinistryAuto: (on) => {
        const state = get();
        const nextPilot = applySetMinistryAuto(state.pilot, on);
        if (nextPilot !== state.pilot) {
          set({ pilot: nextPilot, hasSaveData: true });
        }
      },

      requestFleetLoan: (originId, needed, orderId) => {
        const state = get();
        const currentDay = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const defaultDays =
          state.adminConfig.baseLife?.relocation?.days ?? 10;
        const res = applyRequestFleetLoan(
          state.pilot,
          originId,
          needed,
          orderId || `loan_${currentDay}_${originId}`,
          currentDay,
          defaultDays,
          state.adminConfig
        );
        if (res.lentTotal > 0 && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      recallCmdrLoan: (fleetId, sectorId, purpose) => {
        const state = get();
        const currentDay = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const res = applyRecallCommanderLoan(
          state.pilot,
          fleetId,
          sectorId,
          purpose,
          { currentDay, adminConfig: state.adminConfig }
        );
        if (res.ok && res.pilot !== state.pilot) {
          set({ pilot: res.pilot, hasSaveData: true });
        }
        return res;
      },

      setFleetSelfFight: (fleetId, value) => {
        const state = get();
        const currentDay = Math.max(
          0,
          Math.floor(state.pilot.worldClock?.worldDay ?? 0)
        );
        const nextPilot = applySetFleetSelfFight(
          state.pilot,
          fleetId,
          value,
          currentDay,
          state.adminConfig
        );
        if (nextPilot !== state.pilot) {
          set({ pilot: nextPilot, hasSaveData: true });
        }
      },

      setAutoOrder: (sectorId, kind, on, months) => {
        const state = get();
        const nextPilot = setBaseAutoOrder(
          state.pilot,
          sectorId,
          kind,
          on,
          months,
          state.adminConfig.autoMissions
        );
        if (nextPilot !== state.pilot) {
          set({ pilot: nextPilot, hasSaveData: true });
        }
      },

      joinAutoRun: (runId) => {
        const state = get();
        if (isBattleActive(state)) return false;
        const cancelled = cancelAutoRunForJoin(state.pilot, runId);
        if (!cancelled.ok || !cancelled.run) return false;
        const run = cancelled.run;
        const battleKind: BattleKind =
          run.kind === 'pirate'
            ? 'event'
            : run.kind === 'mission'
              ? 'mission'
              : 'patrol';
        const sourceId: string | null =
          run.kind === 'pirate'
            ? run.sourceId ?? `pir_join_${run.id}`
            : run.kind === 'mission'
              ? run.sourceId ?? null
              : null;
        const rewardMult =
          run.kind === 'pirate'
            ? sanitizePiratesConfig(state.adminConfig.pirates).rewardMult
            : undefined;
        const battleState = createInitialBattleState(
          cancelled.pilot,
          run.sectorId,
          Math.random,
          null,
          state.adminConfig,
          battleKind,
          sourceId,
          rewardMult,
          undefined,
          true,
          {
            remainingAllies: Math.max(0, run.ourLeft),
            remainingEnemies: Math.max(1, run.enemyLeft),
            enemyLevel: run.enemyLevel,
            committedGroups: run.committedGroups,
            ...(run.fleetGroups && run.fleetGroups.length > 0
              ? { fleetGroups: run.fleetGroups }
              : {}),
          }
        );

        let pilotWithReservations = cancelled.pilot;
        if (battleState.forceRef && battleState.lifeInfo?.forceRows) {
          const allRows = [
            ...battleState.lifeInfo.forceRows.ally,
            ...battleState.lifeInfo.forceRows.enemy,
          ];
          for (const row of allRows) {
            const nonSpareCount = Math.max(
              0,
              row.count - (row.spareCount ?? 0)
            );
            if (
              nonSpareCount > 0 &&
              (FORCE_COMMIT_GROUPS as readonly string[]).includes(row.group)
            ) {
              pilotWithReservations = reserveBaseGear(
                pilotWithReservations,
                row.sectorId,
                row.group as (typeof FORCE_COMMIT_GROUPS)[number],
                nonSpareCount,
                battleState.forceRef
              );
            }
          }
        }
        if (battleState.forceRef && battleState.pendingChiVien?.length) {
          for (const pendingCv of battleState.pendingChiVien) {
            if (pendingCv.count > 0) {
              pilotWithReservations = reserveBaseGear(
                pilotWithReservations,
                pendingCv.sourceId,
                'garrison',
                pendingCv.count,
                battleState.forceRef
              );
            }
          }
        }
        const joinFleetIds = Array.from(
          new Set(
            battleState.units
              .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
              .filter((id): id is string => Boolean(id))
          )
        );
        if (joinFleetIds.length > 0) {
          pilotWithReservations = markFleetsInBattle(
            pilotWithReservations,
            joinFleetIds
          );
        }

        soundFx.playConfirm();
        set({
          pilot: pilotWithReservations,
          selectedSectorId: run.sectorId,
          battle: battleState,
          screen: 'BATTLE',
          hasSaveData: true,
          battleLaunchToast: null,
        });
        return true;
      },

      confirmPrestage: () => {
        const { battle } = get();
        if (!battle || !battle.prestage?.active) return;
        const confirmLog: CombatLogEntry = {
          id: `log_prestage_${Date.now()}_${battle.turnCounter}`,
          round: battle.round,
          actorName: 'SYSTEM',
          tag: 'SYSTEM',
          templateKey: 'log.prestageConfirm',
          params: {},
        };
        set({
          battle: {
            ...battle,
            prestage: {
              active: false,
              appliedByUnit: battle.prestage.appliedByUnit,
              useSpareGear: battle.prestage.useSpareGear,
            },
            log: [...battle.log, confirmLog],
          },
        });
      },

      setPrestageUseSpareGear: (use) => {
        const { battle } = get();
        if (!battle || !battle.prestage?.active || battle.summary) return;
        const nextBattle = togglePrestageSpareGear(battle, use);
        if (nextBattle === battle) return;
        set({ battle: nextBattle });
      },

      setPrestageCmdrPick: (cmdrPick) => {
        const state = get();
        const { battle } = state;
        if (!battle || !battle.prestage?.active || battle.summary) return;
        let restoredPilot = battle.forceRef
          ? releaseBaseGear(state.pilot, battle.forceRef)
          : state.pilot;
        const prevFleetIds = Array.from(
          new Set(
            battle.units
              .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
              .filter((id): id is string => Boolean(id))
          )
        );
        if (prevFleetIds.length > 0) {
          restoredPilot = settlePostBattleFleetLosses(
            restoredPilot,
            [],
            Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0)),
            state.adminConfig,
            prevFleetIds,
            battle.sectorId
          ).pilot;
        }
        const safePick =
          typeof cmdrPick === 'number' && Number.isFinite(cmdrPick)
            ? Math.max(0, Math.floor(cmdrPick))
            : undefined;
        launchBattleForSector(
          { ...state, pilot: restoredPilot, battle: null },
          set,
          battle.sectorId,
          {
            kind: battle.kind,
            sourceId: battle.sourceId ?? null,
            ...(battle.sizeOverride !== undefined &&
            battle.sizeOverride !== null
              ? { sizeOverride: battle.sizeOverride }
              : {}),
            cmdrPick: safePick,
          }
        );
      },

      cancelPrestage: () => {
        const state = get();
        const { battle } = state;
        if (!battle || !battle.prestage?.active || battle.summary) return;
        soundFx.playClick();
        let restoredPilot = battle.forceRef
          ? releaseBaseGear(state.pilot, battle.forceRef)
          : state.pilot;
        const cancelFleetIds = Array.from(
          new Set(
            battle.units
              .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
              .filter((id): id is string => Boolean(id))
          )
        );
        if (cancelFleetIds.length > 0) {
          restoredPilot = settlePostBattleFleetLosses(
            restoredPilot,
            [],
            Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0)),
            state.adminConfig,
            cancelFleetIds,
            battle.sectorId
          ).pilot;
        }
        const pilotPatch =
          restoredPilot !== state.pilot ? { pilot: restoredPilot } : {};
        if (state.autoRepeatSession?.active) {
          const stopReason: AutoStopReason =
            state.autoRepeatSession.stopReason ?? 'cancelled';
          set({
            ...pilotPatch,
            battle: null,
            screen: 'HANGAR',
            activeTab: 'map',
            autoRepeatToast: null,
            autoRepeatSession: {
              ...state.autoRepeatSession,
              active: false,
              stopReason,
            },
          });
          return;
        }
        set({
          ...pilotPatch,
          battle: null,
          screen: 'HANGAR',
          activeTab: 'map',
        });
      },

      selectTarget: (unitId) => {
        const { battle } = get();
        if (!battle || battle.summary) return;
        const unit = battle.units.find((u) => u.id === unitId);
        if (!unit || !unit.alive || unit.side !== 'enemy') return;
        soundFx.playClick();
        set({
          battle: {
            ...battle,
            selectedTargetId: unitId,
          },
        });
      },

      selectAllyTarget: (unitId) => {
        const { battle } = get();
        if (!battle || battle.summary) return;
        const unit = battle.units.find((u) => u.id === unitId);
        if (!unit || !unit.alive || unit.side !== 'ally') return;
        soundFx.playClick();
        set({
          battle: {
            ...battle,
            selectedAllyTargetId: unitId,
          },
        });
      },

      logRadarInvalidTarget: (targetName, reasonKey) => {
        const { battle } = get();
        if (!battle || battle.summary) return;
        const rawTarget = String(targetName ?? '').trim() || '—';
        const matchedEnemy = battle.units.find(
          (u) => u.side === 'enemy' && u.name === rawTarget
        );
        const cleanTarget = matchedEnemy
          ? displayUnitName(matchedEnemy, 'ally')
          : rawTarget;
        const nextEntry: CombatLogEntry = {
          id: `log_inv_${Date.now()}_${battle.log.length}`,
          round: battle.round,
          actorName: cleanTarget,
          tag: 'SYSTEM',
          templateKey: 'log.invalidTarget',
          params: {
            target: cleanTarget,
            reasonKey,
          },
        };
        set({
          battle: {
            ...battle,
            log: [...battle.log, nextEntry],
          },
        });
      },

      useBattleSupply: (templateId) => {
        const state = get();
        const { battle } = state;
        if (!battle || battle.summary || battle.isResolving || battle.prestage?.active) {
          return;
        }

        const activeUnitId = battle.turnOrder[battle.activeTurnIndex];
        const activeUnit = battle.units.find((u) => u.id === activeUnitId);
        if (!activeUnit || !activeUnit.isPlayer || !activeUnit.alive) return;

        const activeGear = state.pilot.gears[battle.deployedGearId];
        const maxSlots = sanitizeSupplyLoadoutSlots(
          state.adminConfig?.supplyLoadoutSlots
        );
        const cleanLoadout = sanitizeSupplyLoadout(
          activeGear?.supplyLoadout,
          maxSlots
        );
        if (!cleanLoadout.includes(templateId)) return;

        const template = getSupplyTemplateById(templateId);
        if (!template) return;

        const stock = getSupplyStockCount(state.pilot.consumables, template.id);
        const res = applyBattleSupplyUse({
          units: battle.units,
          supplyByUnit: battle.supplyByUnit,
          unitId: activeUnit.id,
          template,
          stock,
          isOwnTurn: true,
          cfg: state.adminConfig,
          kind: battle.kind,
        });
        if (!res.ok) return;

        let decremented = false;
        const nextConsumables = (state.pilot.consumables ?? [])
          .map((c) => {
            if (
              !decremented &&
              c.kind === 'battle_supply' &&
              c.templateId === template.id
            ) {
              decremented = true;
              return { ...c, quantity: c.quantity - 1 };
            }
            return c;
          })
          .filter((c) => c.quantity > 0);

        const skipVisualFx = state.skipAnimations;
        const muteSound = state.skipAnimations || state.battleSpeed >= 10;
        const uidSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const feedback = buildSupplyUseFeedback({
          units: battle.units,
          round: battle.round,
          actor: activeUnit,
          template,
          result: res,
          uidSuffix,
        });
        playCue(feedback.cue, muteSound);

        const supplyLog = enrichLogEntries([feedback.logEntry], activeUnit);
        const supplyActorAfter =
          res.units.find((u) => u.id === activeUnit.id) ?? activeUnit;
        const supplyVoiced = emitVoice(
          {
            ...battle,
            units: res.units,
            log: [...battle.log, ...supplyLog],
          },
          'supplyUse',
          supplyActorAfter
        );

        set({
          battle: {
            ...battle,
            units: res.units,
            supplyByUnit: res.supplyByUnit,
            log: supplyVoiced.log,
            voice: supplyVoiced.voice,
            popups: skipVisualFx
              ? []
              : [...battle.popups, ...feedback.popups].slice(-18),
            fxEvents: skipVisualFx
              ? []
              : [...battle.fxEvents, feedback.fxEvent].slice(-12),
          },
          pilot: {
            ...state.pilot,
            consumables: nextConsumables,
          },
          hasSaveData: true,
        });
      },

      performPlayerAction: (action, skillId, transferCount) => {
        const state = get();
        const { battle } = state;
        if (!battle || battle.summary || battle.isResolving || battle.prestage?.active) {
          return;
        }

        const activeUnitId = battle.turnOrder[battle.activeTurnIndex];
        const activeUnit = battle.units.find((u) => u.id === activeUnitId);
        if (!activeUnit || !activeUnit.isPlayer || !activeUnit.alive) return;

        const skipVisualFx = state.skipAnimations;
        const muteSound = state.skipAnimations || state.battleSpeed >= 10;

        // Route single_ally skills to selectedAllyTargetId; offensive actions to selectedTargetId
        const skillDef = skillId ? getSkillById(skillId, state.adminConfig) : undefined;
        let clampedTransferCount = transferCount;
        if (action === 'skill' && skillDef?.effectKind === 'sp_transfer') {
          const fluxLv =
            activeUnit.skillLevels[skillDef.id] ?? activeUnit.skillLevel ?? 1;
          const maxAffordable = getMaxAffordableFluxCount(
            battle.units,
            activeUnit.id,
            fluxLv,
            state.adminConfig.fluxTransfer,
            getEffectiveSkillMaxLevel(state.adminConfig)
          );
          clampedTransferCount =
            transferCount === undefined
              ? maxAffordable
              : Math.max(0, Math.min(maxAffordable, Math.floor(transferCount)));
        }
        const resolvedTargetId =
          action === 'skill' && skillDef?.targetType === 'single_ally'
            ? battle.selectedAllyTargetId ?? activeUnit.id
            : battle.selectedTargetId;

        const turnStep2Used = battle.turnStep2Used ?? 0;
        const turnLockedSkillIds = battle.turnLockedSkillIds ?? [];
        const resolution = resolveUnitAction(
          battle.units,
          activeUnit.id,
          action,
          resolvedTargetId,
          battle.round,
          state.adminConfig,
          Math.random,
          skillId,
          clampedTransferCount,
          {
            skipTurnStartTicks: turnStep2Used > 0,
            turnLockedSkillIds,
          }
        );
        playCue(resolution.soundCue, muteSound);

        const targetedEnemy =
          resolvedTargetId &&
          battle.units.some((u) => u.id === resolvedTargetId && u.side === 'enemy')
            ? resolvedTargetId
            : battle.lastPlayerTargetId;

        const aliveEnemies = resolution.updatedUnits.filter(
          (u) => u.side === 'enemy' && u.alive
        );
        const aliveAllies = resolution.updatedUnits.filter(
          (u) => u.side === 'ally' && u.alive
        );

        const nextTurnCounter = battle.turnCounter + 1;
        let nextEvents = [
          ...battle.events,
          ...stampTurnEvents(resolution.events, nextTurnCounter),
        ].slice(-5000);
        const enrichedLogs = enrichLogEntries(resolution.logEntries, activeUnit);
        let nextLog = [...battle.log, ...enrichedLogs];
        const voicedAfterAction = applyActionVoiceHooks({
          state: {
            ...battle,
            units: resolution.updatedUnits,
            log: nextLog,
          },
          beforeUnits: battle.units,
          events: resolution.events,
          actorId: activeUnit.id,
          adminConfig: state.adminConfig,
        });
        nextLog = voicedAfterAction.log;
        const nextVoice = voicedAfterAction.voice;
        let nextPopups = skipVisualFx
          ? []
          : [...battle.popups, ...resolution.popups].slice(-18);
        const nextFx = skipVisualFx
          ? []
          : resolution.fxEvent
          ? [...battle.fxEvents, resolution.fxEvent].slice(-12)
          : battle.fxEvents;
        const nextExploded = skipVisualFx
          ? []
          : resolution.destroyedUnitIds.length > 0
          ? [...battle.explodedUnitIds, ...resolution.destroyedUnitIds].slice(-8)
          : battle.explodedUnitIds;

        const raidPostPlayer = applyRaidPostActionAndWave2({
          battle,
          pilot: state.pilot,
          prevUnits: battle.units,
          updatedUnits: resolution.updatedUnits,
          adminConfig: state.adminConfig,
          skipVisualFx,
          nextLog,
          nextPopups,
          nextEvents,
          nextTurnCounter,
        });
        let nextRaidPlayer = raidPostPlayer.raid;
        let playerResolvedUnits = raidPostPlayer.units;
        nextLog = raidPostPlayer.log;
        nextPopups = raidPostPlayer.popups;
        nextEvents = raidPostPlayer.events;
        const aliveEnemiesAfterRaid = playerResolvedUnits.filter(
          (u) => u.side === 'enemy' && u.alive
        );
        const aliveAlliesAfterRaid = playerResolvedUnits.filter(
          (u) => u.side === 'ally' && u.alive
        );

        const msRetreatedHere = shouldMothershipRetreatNow(
          playerResolvedUnits,
          battle.fleetEventPoolRemaining
        );
        if (
          aliveEnemiesAfterRaid.length === 0 ||
          aliveAlliesAfterRaid.length === 0 ||
          msRetreatedHere
        ) {
          const won = msRetreatedHere || aliveEnemiesAfterRaid.length === 0;
          set(
            finalizeBattleOutcome(
              state,
              {
                ...battle,
                ...(nextRaidPlayer ? { raid: nextRaidPlayer } : {}),
                voice: nextVoice,
                ...(msRetreatedHere ? { mothershipRetreated: true } : {}),
              },
              playerResolvedUnits,
              won,
              false,
              nextLog,
              nextPopups,
              nextFx,
              nextExploded,
              nextEvents,
              nextTurnCounter
            )
          );
          return;
        }
        resolution.updatedUnits = playerResolvedUnits;

        const actorAfter = resolution.updatedUnits.find(
          (u) => u.id === activeUnit.id
        );
        const didCastSkill =
          action === 'skill' &&
          Boolean(skillId) &&
          resolution.events.some(
            (ev) =>
              ev.type === 'skill_cast' &&
              ev.actorId === activeUnit.id &&
              ev.skillId === skillId
          );
        const phaseOutcome = evaluateTurnPhaseAfterAction({
          skill: skillDef,
          didCastSkill,
          actorAlive: Boolean(actorAfter?.alive),
          aliveEnemiesCount: aliveEnemies.length,
          aliveAlliesCount: aliveAllies.length,
          turnStep2Used,
          turnLockedSkillIds,
          cfg: state.adminConfig.turnPhase,
        });

        const playerNext = resolution.updatedUnits.find((u) => u.isPlayer);
        const validFrontEnemies = playerNext
          ? getValidEnemyTargets(resolution.updatedUnits, playerNext, 'attack')
          : aliveEnemies;
        const currentTargetStillAlive = aliveEnemies.some(
          (e) => e.id === battle.selectedTargetId
        );
        const currentAllyStillAlive = aliveAllies.some(
          (a) => a.id === battle.selectedAllyTargetId
        );

        if (phaseOutcome.keepTurn) {
          set({
            battle: {
              ...battle,
              units: resolution.updatedUnits,
              ...(nextRaidPlayer ? { raid: nextRaidPlayer } : {}),
              ...(raidPostPlayer.enemySize !== undefined
                ? { enemySize: raidPostPlayer.enemySize }
                : {}),
              turnOrder: raidPostPlayer.turnOrder,
              voice: nextVoice,
              log: nextLog,
              events: nextEvents,
              popups: nextPopups,
              fxEvents: nextFx,
              explodedUnitIds: nextExploded,
              selectedTargetId: currentTargetStillAlive
                ? battle.selectedTargetId
                : validFrontEnemies[0]?.id ?? aliveEnemiesAfterRaid[0]?.id ?? null,
              selectedAllyTargetId: currentAllyStillAlive
                ? battle.selectedAllyTargetId
                : aliveAlliesAfterRaid[0]?.id ?? null,
              lastPlayerTargetId: targetedEnemy,
              turnStep2Used: phaseOutcome.nextTurnStep2Used,
              turnLockedSkillIds: phaseOutcome.nextTurnLockedSkillIds,
              autoStopNotice: null,
              isResolving: false,
            },
          });
          return;
        }

        // Reconcile upcoming units in current round by live Speed DESC
        const reconciledOrder = reconcileRemainingTurnOrder(
          raidPostPlayer.turnOrder,
          battle.activeTurnIndex,
          resolution.updatedUnits
        );
        const { nextIndex, wrappedRound } = findNextAliveTurnIndex(
          reconciledOrder,
          resolution.updatedUnits,
          battle.activeTurnIndex
        );

        let finalUnits = resolution.updatedUnits;
        let nextTurnOrder = reconciledOrder;
        let finalTurnIndex = nextIndex;
        let nextCapitalDefense = battle.capitalDefense;
        let nextBaseCombatSkills = battle.baseCombatSkills;
        const nextRound = wrappedRound ? battle.round + 1 : battle.round;
        let nextSnapshots = appendRoundSnapshot(
          battle.roundSnapshots,
          battle.round,
          resolution.updatedUnits
        );
        let nextPendingChiVien = battle.pendingChiVien;
        let nextLifeInfo = battle.lifeInfo;
        let nextChiVienBanner = battle.chiVienBanner;
        let nextAllySize = battle.allySize;
        let nextEnemySize = battle.enemySize;
        if (wrappedRound) {
          finalUnits = clearRevealedFlags(resolution.updatedUnits);
          const capRes = onCapitalDefenseRoundStart(
            {
              units: finalUnits,
              capitalDefense: nextCapitalDefense,
              baseCombatSkills: nextBaseCombatSkills,
              guardianPresent: battle.guardianPresent,
              round: nextRound,
            },
            { round: nextRound, adminConfig: get().adminConfig }
          );
          finalUnits = capRes.units;
          nextCapitalDefense = capRes.capitalDefense;
          if (capRes.baseCombatSkills !== undefined) {
            nextBaseCombatSkills = capRes.baseCombatSkills;
          }
          if (capRes.logs.length > 0) {
            nextLog = [...nextLog, ...capRes.logs];
          }
          if (capRes.events.length > 0) {
            nextEvents = [...nextEvents, ...capRes.events];
          }
          if (capRes.popups.length > 0) {
            nextPopups = [...nextPopups, ...capRes.popups];
          }
          const ovSync = syncGuardianOverlordModes(
            finalUnits,
            nextRound,
            get().adminConfig
          );
          finalUnits = ovSync.units;
          if (ovSync.logs.length > 0) {
            nextLog = [...nextLog, ...ovSync.logs];
          }
          const cvArr = applyChiVienArrivals(
            {
              units: finalUnits,
              pendingChiVien: nextPendingChiVien,
              lifeInfo: nextLifeInfo,
              allySize: nextAllySize,
              enemySize: nextEnemySize,
            },
            nextRound,
            get().adminConfig
          );
          finalUnits = cvArr.units;
          nextPendingChiVien = cvArr.pendingChiVien;
          nextLifeInfo = cvArr.lifeInfo;
          if (cvArr.chiVienBanner) {
            nextChiVienBanner = cvArr.chiVienBanner;
          }
          if (cvArr.logs.length > 0) {
            nextLog = [...nextLog, ...cvArr.logs];
          }
          if (cvArr.addedCount > 0) {
            nextAllySize = cvArr.allySize;
            nextEnemySize = cvArr.enemySize;
          }
          if (nextRaidPlayer) {
            const raidRs = onRaidRoundStart(
              { ...battle, units: finalUnits, raid: nextRaidPlayer },
              nextRound,
              get().adminConfig
            );
            finalUnits = raidRs.units;
            nextRaidPlayer = raidRs.raid;
            if (raidRs.logs.length > 0) nextLog = [...nextLog, ...raidRs.logs];
            if (!skipVisualFx && raidRs.popups.length > 0) {
              nextPopups = [...nextPopups, ...raidRs.popups].slice(-18);
            }
            if (raidRs.events.length > 0) {
              nextEvents = [
                ...nextEvents,
                ...stampTurnEvents(raidRs.events, nextTurnCounter),
              ].slice(-5000);
            }
            if (raidRs.crashLost) {
              set(
                finalizeBattleOutcome(
                  state,
                  { ...battle, round: nextRound, raid: nextRaidPlayer, voice: nextVoice },
                  finalUnits,
                  false,
                  false,
                  nextLog,
                  nextPopups,
                  nextFx,
                  nextExploded,
                  nextEvents,
                  nextTurnCounter
                )
              );
              return;
            }
          }
          nextTurnOrder = sortTurnOrder(finalUnits);
          const firstAliveIdx = nextTurnOrder.findIndex((id) =>
            finalUnits.some((u) => u.id === id && u.alive)
          );
          finalTurnIndex = Math.max(0, firstAliveIdx);
          nextSnapshots = appendRoundSnapshot(
            nextSnapshots,
            nextRound,
            finalUnits
          );
          const enrageLogs = buildEnrageActivationLogs(
            nextRound,
            get().adminConfig,
            nextLog
          );
          if (enrageLogs.length > 0) {
            nextLog = [...nextLog, ...enrageLogs];
          }
        }

        const nextSupplyByUnit = tickBattleSupplyForUnit(
          battle.supplyByUnit,
          activeUnit.id
        );

        set({
          battle: {
            ...battle,
            units: finalUnits,
            ...(nextRaidPlayer ? { raid: nextRaidPlayer } : {}),
            ...(nextAllySize !== undefined ? { allySize: nextAllySize } : {}),
            ...(nextEnemySize !== undefined
              ? { enemySize: nextEnemySize }
              : raidPostPlayer.enemySize !== undefined
              ? { enemySize: raidPostPlayer.enemySize }
              : {}),
            ...(nextLifeInfo !== undefined ? { lifeInfo: nextLifeInfo } : {}),
            ...(nextPendingChiVien !== undefined
              ? { pendingChiVien: nextPendingChiVien }
              : {}),
            ...(nextChiVienBanner !== undefined
              ? { chiVienBanner: nextChiVienBanner }
              : {}),
            ...(nextCapitalDefense !== undefined
              ? { capitalDefense: nextCapitalDefense }
              : {}),
            ...(nextBaseCombatSkills !== undefined
              ? { baseCombatSkills: nextBaseCombatSkills }
              : {}),
            voice: nextVoice,
            supplyByUnit: nextSupplyByUnit,
            turnCounter: nextTurnCounter,
            log: nextLog,
            events: nextEvents,
            roundSnapshots: nextSnapshots,
            popups: nextPopups,
            fxEvents: nextFx,
            explodedUnitIds: nextExploded,
            turnOrder: nextTurnOrder,
            activeTurnIndex: finalTurnIndex,
            round: nextRound,
            selectedTargetId: currentTargetStillAlive
              ? battle.selectedTargetId
              : validFrontEnemies[0]?.id ?? aliveEnemies[0]?.id ?? null,
            selectedAllyTargetId: currentAllyStillAlive
              ? battle.selectedAllyTargetId
              : aliveAllies[0]?.id ?? null,
            lastPlayerTargetId: targetedEnemy,
            turnStep2Used: 0,
            turnLockedSkillIds: [],
            autoStopNotice: null,
            isResolving: false,
          },
        });
      },

      performAutoPlayerTurn: () => {
        let state = get();
        let { battle } = state;
        if (
          !battle ||
          battle.summary ||
          battle.isResolving ||
          battle.prestage?.active ||
          !state.autoBattleEnabled
        ) {
          return;
        }

        const activeUnitId = battle.turnOrder[battle.activeTurnIndex];
        let activeUnit = battle.units.find((u) => u.id === activeUnitId);
        if (!activeUnit || !activeUnit.isPlayer || !activeUnit.alive) return;

        let deployedGear = state.pilot.gears[battle.deployedGearId];
        let tactics = deployedGear.tactics;

        // 0. Auto supplies (when enabled in Simple tactics, runs at start of player's auto turn)
        const autoSuppliesCfg = sanitizeAutoSuppliesConfig(
          tactics.simple?.autoSupplies
        );
        if (autoSuppliesCfg.enabled) {
          const usesPerTurn = sanitizeSupplyUsesPerTurn(
            state.adminConfig?.supplyUsesPerTurn
          );
          for (let i = 0; i < usesPerTurn; i++) {
            const curState = get();
            const curBattle = curState.battle;
            if (
              !curBattle ||
              curBattle.summary ||
              curBattle.isResolving ||
              curBattle.prestage?.active ||
              !curState.autoBattleEnabled
            ) {
              return;
            }
            const curUnit = curBattle.units.find((u) => u.id === activeUnitId);
            if (!curUnit || !curUnit.isPlayer || !curUnit.alive) return;
            const curGear = curState.pilot.gears[curBattle.deployedGearId];
            const maxSlots = sanitizeSupplyLoadoutSlots(
              curState.adminConfig?.supplyLoadoutSlots
            );
            const loadoutIds = sanitizeSupplyLoadout(
              curGear?.supplyLoadout,
              maxSlots
            );
            const loadoutTemplates = loadoutIds
              .map((id) => getSupplyTemplateById(id))
              .filter((t): t is NonNullable<typeof t> => Boolean(t));
            if (loadoutTemplates.length === 0) break;
            const stockByTemplate: Record<string, number> = {};
            for (const tpl of loadoutTemplates) {
              stockByTemplate[tpl.id] = getSupplyStockCount(
                curState.pilot.consumables,
                tpl.id
              );
            }
            const picks = pickAutoSupplies({
              unit: curUnit,
              loadoutTemplates,
              stockByTemplate,
              unitState: curBattle.supplyByUnit?.[curUnit.id],
              cfg: autoSuppliesCfg,
              adminCfg: curState.adminConfig,
              kind: curBattle.kind,
              units: curBattle.units,
            });
            if (picks.length === 0) break;
            curState.useBattleSupply(picks[0]);
          }

          state = get();
          battle = state.battle;
          if (
            !battle ||
            battle.summary ||
            battle.isResolving ||
            battle.prestage?.active ||
            !state.autoBattleEnabled
          ) {
            return;
          }
          const refreshedUnit = battle.units.find((u) => u.id === activeUnitId);
          if (!refreshedUnit || !refreshedUnit.isPlayer || !refreshedUnit.alive) {
            return;
          }
          activeUnit = refreshedUnit;
          deployedGear = state.pilot.gears[battle.deployedGearId];
          tactics = deployedGear.tactics;
        }

        // 1. Evaluate Safety Stops before executing Auto turn
        const safetyEval = evaluateAutoSafety(
          battle,
          activeUnit,
          tactics.safety,
          state.adminConfig
        );
        if (safetyEval.shouldRetreat) {
          set((prev) => ({
            autoBattleEnabled: false,
            autoRepeatSession: prev.autoRepeatSession?.active
              ? {
                  ...prev.autoRepeatSession,
                  stopReason: 'auto_retreat',
                }
              : prev.autoRepeatSession,
          }));
          get().retreatBattle();
          return;
        }
        if (safetyEval.shouldStopAuto && safetyEval.reason) {
          soundFx.playEvade();
          const safetyReason = safetyEval.reason;
          set((prev) => ({
            autoBattleEnabled: false,
            autoRepeatSession: prev.autoRepeatSession?.active
              ? {
                  ...prev.autoRepeatSession,
                  active: false,
                  stopReason: safetyReason,
                }
              : prev.autoRepeatSession,
            battle: prev.battle
              ? {
                  ...prev.battle,
                  autoStopNotice: safetyReason,
                  log: prev.autoRepeatSession?.active
                    ? [
                        ...prev.battle.log,
                        {
                          id: `log_repeat_stop_${Date.now()}_${prev.battle.turnCounter}`,
                          round: prev.battle.round,
                          actorName: 'SYSTEM',
                          tag: 'SYSTEM' as const,
                          templateKey: 'log.autoRepeatStopped' as const,
                          params: {
                            reason: safetyReason,
                            streak: clampDefeatStreakLimit(
                              prev.autoRepeatDefeatStreakLimit
                            ),
                          },
                        },
                      ]
                    : prev.battle.log,
                }
              : null,
          }));
          return;
        }

        // 2. Evaluate pure Tactics engine with multi-step support (step 2 buffs + step 3 main action)
        const skipVisualFx = state.skipAnimations;
        const muteSound = state.skipAnimations || state.battleSpeed >= 10;
        const resolution = resolveMultiStepTurn({
          units: battle.units,
          actorId: activeUnit.id,
          round: battle.round,
          adminConfig: state.adminConfig,
          rng: Math.random,
          initialTurnStep2Used: battle.turnStep2Used ?? 0,
          initialTurnLockedSkillIds: battle.turnLockedSkillIds ?? [],
          chooseNextDecision: (
            curUnits,
            curActor,
            lockedSkillIds,
            _stepIdx,
            step2UsedSoFar
          ) => {
            if (
              pickLidarCast(
                curUnits,
                curActor,
                {
                  role: 'player',
                  lidarAuto: tactics.simple?.lidarAuto,
                  adminConfig: state.adminConfig,
                  step2UsedSoFar,
                  turnLockedSkillIds: lockedSkillIds,
                },
                Math.random
              )
            ) {
              return {
                action: 'skill',
                targetId: null,
                skillId: LIDAR_SKILL_ID,
                matchedRuleIndex: null,
              };
            }
            const fluxAutoCfg = sanitizeFluxAutoConfig(tactics.simple?.fluxAuto);
            const autoFluxCount = pickFluxAutoCount(
              curUnits,
              curActor,
              {
                fluxAuto: fluxAutoCfg,
                adminConfig: state.adminConfig,
                step2UsedSoFar,
                turnLockedSkillIds: lockedSkillIds,
              },
              Math.random
            );
            if (autoFluxCount > 0) {
              return {
                action: 'skill',
                targetId: null,
                skillId: FLUX_SKILL_ID,
                transferCount: autoFluxCount,
                matchedRuleIndex: null,
              };
            }
            let choice = chooseAction(
              {
                ...battle,
                units: curUnits,
                turnLockedSkillIds: lockedSkillIds,
              },
              curActor,
              tactics,
              Math.random,
              state.adminConfig
            );
            let autoTransferCount: number | undefined;
            const chosenSkillDef =
              choice.action === 'skill' && choice.skillId
                ? getSkillById(choice.skillId, state.adminConfig)
                : undefined;
            if (chosenSkillDef?.effectKind === 'sp_transfer') {
              const fluxCfg = sanitizeFluxTransferConfig(
                state.adminConfig.fluxTransfer
              );
              const pressure = computeFluxBattlePressure(curUnits, curActor.side);
              const count = fluxAutoCfg.enabled
                ? pickFluxCount(
                    curUnits,
                    curActor.id,
                    {
                      ...fluxCfg,
                      spEconomy: state.adminConfig.spEconomy,
                      skillMaxLevel: getEffectiveSkillMaxLevel(state.adminConfig),
                    },
                    pressure,
                    Math.random
                  )
                : 0;
              if (count > 0) {
                autoTransferCount = count;
              } else {
                const validEnemies = getValidEnemyTargets(
                  curUnits,
                  curActor,
                  'attack'
                );
                const fallbackEnemy = [...validEnemies].sort(
                  (a, b) => a.hp - b.hp
                )[0];
                choice = fallbackEnemy
                  ? {
                      action: 'attack',
                      targetId: fallbackEnemy.id,
                      matchedRuleIndex: null,
                    }
                  : {
                      action: 'defend',
                      targetId: null,
                      matchedRuleIndex: null,
                    };
              }
            }
            return {
              action: choice.action,
              targetId: choice.targetId,
              skillId: choice.skillId,
              transferCount: autoTransferCount,
              matchedRuleIndex: choice.matchedRuleIndex,
            };
          },
        });
        playCue(resolution.soundCue, muteSound);

        const autoRuleNumber =
          resolution.lastMatchedRuleIndex !== null
            ? resolution.lastMatchedRuleIndex + 1
            : 0;
        const lastTargetId = resolution.lastDecision?.targetId ?? null;
        const targetedEnemy =
          lastTargetId &&
          battle.units.some((u) => u.id === lastTargetId && u.side === 'enemy')
            ? lastTargetId
            : battle.lastPlayerTargetId;

        const aliveEnemies = resolution.updatedUnits.filter(
          (u) => u.side === 'enemy' && u.alive
        );
        const aliveAllies = resolution.updatedUnits.filter(
          (u) => u.side === 'ally' && u.alive
        );

        const nextTurnCounter = battle.turnCounter + 1;
        let nextEvents = [
          ...battle.events,
          ...stampTurnEvents(resolution.events, nextTurnCounter),
        ].slice(-5000);
        const enrichedLogs = enrichLogEntries(
          resolution.logEntries,
          activeUnit,
          autoRuleNumber
        );
        let nextLog = [...battle.log, ...enrichedLogs];
        const voicedAfterAuto = applyActionVoiceHooks({
          state: {
            ...battle,
            units: resolution.updatedUnits,
            log: nextLog,
          },
          beforeUnits: battle.units,
          events: resolution.events,
          actorId: activeUnit.id,
          adminConfig: state.adminConfig,
        });
        nextLog = voicedAfterAuto.log;
        const nextVoice = voicedAfterAuto.voice;
        let nextPopups = skipVisualFx
          ? []
          : [...battle.popups, ...resolution.popups].slice(-18);
        const nextFx = skipVisualFx
          ? []
          : resolution.fxEvents.length > 0
          ? [...battle.fxEvents, ...resolution.fxEvents].slice(-12)
          : battle.fxEvents;
        const nextExploded = skipVisualFx
          ? []
          : resolution.destroyedUnitIds.length > 0
          ? [...battle.explodedUnitIds, ...resolution.destroyedUnitIds].slice(-8)
          : battle.explodedUnitIds;

        const raidPostAuto = applyRaidPostActionAndWave2({
          battle,
          pilot: state.pilot,
          prevUnits: battle.units,
          updatedUnits: resolution.updatedUnits,
          adminConfig: state.adminConfig,
          skipVisualFx,
          nextLog,
          nextPopups,
          nextEvents,
          nextTurnCounter,
        });
        let nextRaidAuto = raidPostAuto.raid;
        const autoResolvedUnits = raidPostAuto.units;
        nextLog = raidPostAuto.log;
        nextPopups = raidPostAuto.popups;
        nextEvents = raidPostAuto.events;
        const aliveEnemiesAuto = autoResolvedUnits.filter(
          (u) => u.side === 'enemy' && u.alive
        );
        const aliveAlliesAuto = autoResolvedUnits.filter(
          (u) => u.side === 'ally' && u.alive
        );

        const msRetreatedAuto = shouldMothershipRetreatNow(
          autoResolvedUnits,
          battle.fleetEventPoolRemaining
        );
        if (
          aliveEnemiesAuto.length === 0 ||
          aliveAlliesAuto.length === 0 ||
          msRetreatedAuto
        ) {
          const won = msRetreatedAuto || aliveEnemiesAuto.length === 0;
          set(
            finalizeBattleOutcome(
              state,
              {
                ...battle,
                ...(nextRaidAuto ? { raid: nextRaidAuto } : {}),
                voice: nextVoice,
                ...(msRetreatedAuto ? { mothershipRetreated: true } : {}),
              },
              autoResolvedUnits,
              won,
              false,
              nextLog,
              nextPopups,
              nextFx,
              nextExploded,
              nextEvents,
              nextTurnCounter
            )
          );
          return;
        }
        resolution.updatedUnits = autoResolvedUnits;

        const reconciledOrder = reconcileRemainingTurnOrder(
          raidPostAuto.turnOrder,
          battle.activeTurnIndex,
          resolution.updatedUnits
        );
        const { nextIndex, wrappedRound } = findNextAliveTurnIndex(
          reconciledOrder,
          resolution.updatedUnits,
          battle.activeTurnIndex
        );

        let finalUnits = resolution.updatedUnits;
        let nextTurnOrder = reconciledOrder;
        let finalTurnIndex = nextIndex;
        let nextCapitalDefense = battle.capitalDefense;
        const nextRound = wrappedRound ? battle.round + 1 : battle.round;
        let nextSnapshots = appendRoundSnapshot(
          battle.roundSnapshots,
          battle.round,
          resolution.updatedUnits
        );
        let nextPendingChiVien = battle.pendingChiVien;
        let nextLifeInfo = battle.lifeInfo;
        let nextChiVienBanner = battle.chiVienBanner;
        let nextAllySize = battle.allySize;
        let nextEnemySize = battle.enemySize;
        if (wrappedRound) {
          finalUnits = clearRevealedFlags(resolution.updatedUnits);
          const capRes = onCapitalDefenseRoundStart(
            {
              units: finalUnits,
              capitalDefense: nextCapitalDefense,
              guardianPresent: battle.guardianPresent,
              round: nextRound,
            },
            { round: nextRound, adminConfig: get().adminConfig }
          );
          finalUnits = capRes.units;
          nextCapitalDefense = capRes.capitalDefense;
          if (capRes.logs.length > 0) {
            nextLog = [...nextLog, ...capRes.logs];
          }
          if (capRes.events.length > 0) {
            nextEvents = [...nextEvents, ...capRes.events];
          }
          if (capRes.popups.length > 0) {
            nextPopups = [...nextPopups, ...capRes.popups];
          }
          const ovSync = syncGuardianOverlordModes(
            finalUnits,
            nextRound,
            get().adminConfig
          );
          finalUnits = ovSync.units;
          if (ovSync.logs.length > 0) {
            nextLog = [...nextLog, ...ovSync.logs];
          }
          const cvArr = applyChiVienArrivals(
            {
              units: finalUnits,
              pendingChiVien: nextPendingChiVien,
              lifeInfo: nextLifeInfo,
              allySize: nextAllySize,
              enemySize: nextEnemySize,
            },
            nextRound,
            get().adminConfig
          );
          finalUnits = cvArr.units;
          nextPendingChiVien = cvArr.pendingChiVien;
          nextLifeInfo = cvArr.lifeInfo;
          if (cvArr.chiVienBanner) {
            nextChiVienBanner = cvArr.chiVienBanner;
          }
          if (cvArr.logs.length > 0) {
            nextLog = [...nextLog, ...cvArr.logs];
          }
          if (cvArr.addedCount > 0) {
            nextAllySize = cvArr.allySize;
            nextEnemySize = cvArr.enemySize;
          }
          if (nextRaidAuto) {
            const raidRs = onRaidRoundStart(
              { ...battle, units: finalUnits, raid: nextRaidAuto },
              nextRound,
              get().adminConfig
            );
            finalUnits = raidRs.units;
            nextRaidAuto = raidRs.raid;
            if (raidRs.logs.length > 0) nextLog = [...nextLog, ...raidRs.logs];
            if (!skipVisualFx && raidRs.popups.length > 0) {
              nextPopups = [...nextPopups, ...raidRs.popups].slice(-18);
            }
            if (raidRs.events.length > 0) {
              nextEvents = [
                ...nextEvents,
                ...stampTurnEvents(raidRs.events, nextTurnCounter),
              ].slice(-5000);
            }
            if (raidRs.crashLost) {
              set(
                finalizeBattleOutcome(
                  state,
                  { ...battle, round: nextRound, raid: nextRaidAuto, voice: nextVoice },
                  finalUnits,
                  false,
                  false,
                  nextLog,
                  nextPopups,
                  nextFx,
                  nextExploded,
                  nextEvents,
                  nextTurnCounter
                )
              );
              return;
            }
          }
          nextTurnOrder = sortTurnOrder(finalUnits);
          const firstAliveIdx = nextTurnOrder.findIndex((id) =>
            finalUnits.some((u) => u.id === id && u.alive)
          );
          finalTurnIndex = Math.max(0, firstAliveIdx);
          nextSnapshots = appendRoundSnapshot(
            nextSnapshots,
            nextRound,
            finalUnits
          );
          const enrageLogs = buildEnrageActivationLogs(
            nextRound,
            get().adminConfig,
            nextLog
          );
          if (enrageLogs.length > 0) {
            nextLog = [...nextLog, ...enrageLogs];
          }
        }

        const currentTargetStillAlive = aliveEnemiesAuto.some(
          (e) => e.id === (targetedEnemy ?? battle.selectedTargetId)
        );
        const currentAllyStillAlive = aliveAlliesAuto.some(
          (a) => a.id === battle.selectedAllyTargetId
        );

        const nextSupplyByUnit = tickBattleSupplyForUnit(
          battle.supplyByUnit,
          activeUnit.id
        );

        set({
          battle: {
            ...battle,
            units: finalUnits,
            ...(nextRaidAuto ? { raid: nextRaidAuto } : {}),
            ...(nextAllySize !== undefined ? { allySize: nextAllySize } : {}),
            ...(nextEnemySize !== undefined
              ? { enemySize: nextEnemySize }
              : raidPostAuto.enemySize !== undefined
              ? { enemySize: raidPostAuto.enemySize }
              : {}),
            ...(nextLifeInfo !== undefined ? { lifeInfo: nextLifeInfo } : {}),
            ...(nextPendingChiVien !== undefined
              ? { pendingChiVien: nextPendingChiVien }
              : {}),
            ...(nextChiVienBanner !== undefined
              ? { chiVienBanner: nextChiVienBanner }
              : {}),
            ...(nextCapitalDefense !== undefined
              ? { capitalDefense: nextCapitalDefense }
              : {}),
            voice: nextVoice,
            supplyByUnit: nextSupplyByUnit,
            turnCounter: nextTurnCounter,
            log: nextLog,
            events: nextEvents,
            roundSnapshots: nextSnapshots,
            popups: nextPopups,
            fxEvents: nextFx,
            explodedUnitIds: nextExploded,
            turnOrder: nextTurnOrder,
            activeTurnIndex: finalTurnIndex,
            round: nextRound,
            selectedTargetId: currentTargetStillAlive
              ? targetedEnemy ?? battle.selectedTargetId
              : aliveEnemies[0]?.id ?? null,
            selectedAllyTargetId: currentAllyStillAlive
              ? battle.selectedAllyTargetId
              : aliveAllies[0]?.id ?? null,
            lastPlayerTargetId: targetedEnemy,
            turnStep2Used: 0,
            turnLockedSkillIds: [],
            autoStopNotice: null,
            isResolving: false,
          },
        });
      },

      performAiTurn: () => {
        const state = get();
        const { battle } = state;
        if (!battle || battle.summary || battle.prestage?.active) return;

        const activeUnitId = battle.turnOrder[battle.activeTurnIndex];
        const activeUnit = battle.units.find((u) => u.id === activeUnitId);

        if (!activeUnit || !activeUnit.alive) {
          const { nextIndex, wrappedRound } = findNextAliveTurnIndex(
            battle.turnOrder,
            battle.units,
            battle.activeTurnIndex
          );
          let nextUnits = battle.units;
          let nextTurnOrder = battle.turnOrder;
          let finalTurnIndex = nextIndex;
          let nextCapitalDefense = battle.capitalDefense;
          let nextLog = battle.log;
          let nextEvents = battle.events;
          let nextPopups = battle.popups;
          const nextRound = wrappedRound ? battle.round + 1 : battle.round;
          let nextPendingChiVien = battle.pendingChiVien;
          let nextLifeInfo = battle.lifeInfo;
          let nextChiVienBanner = battle.chiVienBanner;
          let nextAllySize = battle.allySize;
          let nextEnemySize = battle.enemySize;
          if (wrappedRound) {
            nextUnits = clearRevealedFlags(battle.units);
            const capRes = onCapitalDefenseRoundStart(
              {
                units: nextUnits,
                capitalDefense: nextCapitalDefense,
                guardianPresent: battle.guardianPresent,
                round: nextRound,
              },
              { round: nextRound, adminConfig: get().adminConfig }
            );
            nextUnits = capRes.units;
            nextCapitalDefense = capRes.capitalDefense;
            if (capRes.logs.length > 0) {
              nextLog = [...nextLog, ...capRes.logs];
            }
            if (capRes.events.length > 0) {
              nextEvents = [...nextEvents, ...capRes.events];
            }
            if (capRes.popups.length > 0) {
              nextPopups = [...nextPopups, ...capRes.popups];
            }
            const ovSync = syncGuardianOverlordModes(
              nextUnits,
              nextRound,
              get().adminConfig
            );
            nextUnits = ovSync.units;
            if (ovSync.logs.length > 0) {
              nextLog = [...nextLog, ...ovSync.logs];
            }
            const cvArr = applyChiVienArrivals(
              {
                units: nextUnits,
                pendingChiVien: nextPendingChiVien,
                lifeInfo: nextLifeInfo,
                allySize: nextAllySize,
                enemySize: nextEnemySize,
              },
              nextRound,
              get().adminConfig
            );
            nextUnits = cvArr.units;
            nextPendingChiVien = cvArr.pendingChiVien;
            nextLifeInfo = cvArr.lifeInfo;
            if (cvArr.chiVienBanner) {
              nextChiVienBanner = cvArr.chiVienBanner;
            }
            if (cvArr.logs.length > 0) {
              nextLog = [...nextLog, ...cvArr.logs];
            }
            if (cvArr.addedCount > 0) {
              nextAllySize = cvArr.allySize;
              nextEnemySize = cvArr.enemySize;
            }
            if (battle.raid) {
              const raidRs = onRaidRoundStart(
                { ...battle, units: nextUnits, raid: battle.raid },
                nextRound,
                get().adminConfig
              );
              nextUnits = raidRs.units;
              if (raidRs.logs.length > 0) nextLog = [...nextLog, ...raidRs.logs];
              if (raidRs.popups.length > 0) {
                nextPopups = [...nextPopups, ...raidRs.popups].slice(-18);
              }
              if (raidRs.events.length > 0) {
                nextEvents = [...nextEvents, ...raidRs.events].slice(-5000);
              }
              if (raidRs.crashLost) {
                set(
                  finalizeBattleOutcome(
                    state,
                    { ...battle, round: nextRound, raid: raidRs.raid },
                    nextUnits,
                    false,
                    false,
                    nextLog,
                    nextPopups,
                    battle.fxEvents,
                    battle.explodedUnitIds,
                    nextEvents,
                    battle.turnCounter
                  )
                );
                return;
              }
              battle.raid = raidRs.raid;
            }
            nextTurnOrder = sortTurnOrder(nextUnits);
            finalTurnIndex = Math.max(
              0,
              nextTurnOrder.findIndex((id) =>
                nextUnits.some((u) => u.id === id && u.alive)
              )
            );
          }
          set({
            battle: {
              ...battle,
              units: nextUnits,
              ...(battle.raid ? { raid: battle.raid } : {}),
              ...(nextAllySize !== undefined ? { allySize: nextAllySize } : {}),
              ...(nextEnemySize !== undefined ? { enemySize: nextEnemySize } : {}),
              ...(nextLifeInfo !== undefined ? { lifeInfo: nextLifeInfo } : {}),
              ...(nextPendingChiVien !== undefined
                ? { pendingChiVien: nextPendingChiVien }
                : {}),
              ...(nextChiVienBanner !== undefined
                ? { chiVienBanner: nextChiVienBanner }
                : {}),
              ...(nextCapitalDefense !== undefined
                ? { capitalDefense: nextCapitalDefense }
                : {}),
              log: nextLog,
              events: nextEvents,
              popups: nextPopups,
              turnOrder: nextTurnOrder,
              activeTurnIndex: finalTurnIndex,
              round: nextRound,
              turnStep2Used: 0,
              turnLockedSkillIds: [],
            },
          });
          return;
        }

        // If player is mid-Charge Shot or Stunned (CC02), auto-resolve their turn immediately!
        const playerIsCharging =
          activeUnit.isPlayer &&
          activeUnit.statuses.some((s) => s.type === 'charging');
        const actorIsStunned = isUnitStunned(activeUnit, state.adminConfig);
        const playerIsStunned = activeUnit.isPlayer && actorIsStunned;
        if (activeUnit.isPlayer && !playerIsCharging && !playerIsStunned) return;

        const skipVisualFx = state.skipAnimations;
        const muteSound = state.skipAnimations || state.battleSpeed >= 10;

        let workingBattle = battle;
        let workingActor = activeUnit;
        let npcSupplyEvents: BattleEvent[] = [];
        const npcCfg = sanitizeNpcSupplyConfig(state.adminConfig?.npcSupply);
        if (
          !playerIsCharging &&
          !actorIsStunned &&
          !activeUnit.isPlayer &&
          !(activeUnit.isStructure && !activeUnit.isBoss) &&
          workingBattle.npcSupply &&
          npcCfg.enabled
        ) {
          const supplyStep = runNpcSupplyStep({
            battle: workingBattle,
            unitId: activeUnit.id,
            npcCfg,
            adminConfig: state.adminConfig,
            templates: SUPPLY_TEMPLATES,
            rng: Math.random,
          });
          const usedSupplyInStep =
            supplyStep.battle.log.length > workingBattle.log.length;
          workingBattle = supplyStep.battle;
          npcSupplyEvents = supplyStep.events;
          workingActor =
            workingBattle.units.find((u) => u.id === activeUnit.id) ??
            activeUnit;
          if (usedSupplyInStep) {
            workingBattle = emitVoice(workingBattle, 'supplyUse', workingActor);
          }
        }

        let raidTurnOverride: ReturnType<typeof resolveKemeteRaidTurn> | null =
          null;
        if (
          workingBattle.raid &&
          !workingActor.isPlayer &&
          workingActor.alive &&
          (workingActor.raidRole === 'kemete' ||
            workingActor.raidRole === 'sentinel')
        ) {
          raidTurnOverride =
            workingActor.raidRole === 'kemete'
              ? resolveKemeteRaidTurn(
                  workingBattle,
                  workingActor.id,
                  state.adminConfig,
                  Math.random
                )
              : resolveSentinelRaidTurn(
                  workingBattle,
                  workingActor.id,
                  state.adminConfig,
                  Math.random
                );
          if (raidTurnOverride.handled) {
            workingBattle = { ...workingBattle, raid: raidTurnOverride.raid };
          } else {
            raidTurnOverride = null;
          }
        }

        const resolution = raidTurnOverride
          ? {
              updatedUnits: raidTurnOverride.units,
              logEntries: raidTurnOverride.logs,
              popups: raidTurnOverride.popups,
              events: raidTurnOverride.events,
              fxEvents: raidTurnOverride.fxEvents ?? ([] as CombatFxEvent[]),
              destroyedUnitIds: raidTurnOverride.units
                .filter((u, idx) => workingBattle.units[idx]?.alive && !u.alive)
                .map((u) => u.id),
              soundCue: 'laser' as const,
            }
          : resolveMultiStepTurn({
              units: workingBattle.units,
              actorId: workingActor.id,
              round: workingBattle.round,
              adminConfig: state.adminConfig,
              rng: Math.random,
              initialTurnStep2Used: workingBattle.turnStep2Used ?? 0,
              initialTurnLockedSkillIds: workingBattle.turnLockedSkillIds ?? [],
              chooseNextDecision: (
                curUnits,
                curActor,
                lockedSkillIds,
                _stepIdx,
                step2UsedSoFar
              ) =>
                playerIsStunned
                  ? {
                      action: 'defend',
                      targetId: null,
                    }
                  : playerIsCharging
                  ? {
                      action: 'attack',
                      targetId: workingBattle.selectedTargetId,
                    }
                  : chooseAiDecision(
                      curActor,
                      curUnits,
                      Math.random,
                      state.adminConfig,
                      lockedSkillIds,
                      step2UsedSoFar
                    ),
            });
        playCue(resolution.soundCue, muteSound);

        const aliveEnemies = resolution.updatedUnits.filter(
          (u) => u.side === 'enemy' && u.alive
        );
        const aliveAllies = resolution.updatedUnits.filter(
          (u) => u.side === 'ally' && u.alive
        );

        const nextTurnCounter = workingBattle.turnCounter + 1;
        let nextEvents = [
          ...workingBattle.events,
          ...stampTurnEvents(npcSupplyEvents, nextTurnCounter),
          ...stampTurnEvents(resolution.events, nextTurnCounter),
        ].slice(-5000);
        const enrichedLogs = enrichLogEntries(
          resolution.logEntries,
          workingActor
        );
        let nextLog = [...workingBattle.log, ...enrichedLogs];
        const voicedAfterAi = applyActionVoiceHooks({
          state: {
            ...workingBattle,
            units: resolution.updatedUnits,
            log: nextLog,
          },
          beforeUnits: workingBattle.units,
          events: resolution.events,
          actorId: workingActor.id,
          adminConfig: state.adminConfig,
        });
        nextLog = voicedAfterAi.log;
        const nextVoice = voicedAfterAi.voice;
        let nextPopups = skipVisualFx
          ? []
          : [...workingBattle.popups, ...resolution.popups].slice(-18);
        const nextFx = skipVisualFx
          ? []
          : resolution.fxEvents.length > 0
          ? [...workingBattle.fxEvents, ...resolution.fxEvents].slice(-12)
          : workingBattle.fxEvents;
        const nextExploded = skipVisualFx
          ? []
          : resolution.destroyedUnitIds.length > 0
          ? [...workingBattle.explodedUnitIds, ...resolution.destroyedUnitIds].slice(-8)
          : workingBattle.explodedUnitIds;

        let nextUnitsAfterAi = resolution.updatedUnits;
        let nextPoolRemainingAfterAi = workingBattle.fleetEventPoolRemaining;
        if (workingActor.isMothership && workingActor.alive) {
          const msTurn = resolveMothershipTurnSkills({
            units: nextUnitsAfterAi,
            mothershipId: workingActor.id,
            fleetEventPoolRemaining: nextPoolRemainingAfterAi ?? 0,
          });
          nextUnitsAfterAi = msTurn.units;
          nextPoolRemainingAfterAi = msTurn.fleetEventPoolRemaining;
        }
        const raidPostAi = applyRaidPostActionAndWave2({
          battle: workingBattle,
          pilot: state.pilot,
          prevUnits: workingBattle.units,
          updatedUnits: nextUnitsAfterAi,
          adminConfig: state.adminConfig,
          skipVisualFx,
          nextLog,
          nextPopups,
          nextEvents,
          nextTurnCounter,
        });
        let nextRaidAi = raidPostAi.raid;
        nextUnitsAfterAi = raidPostAi.units;
        nextLog = raidPostAi.log;
        nextPopups = raidPostAi.popups;
        nextEvents = raidPostAi.events;

        const aliveEnemiesAfterMs = nextUnitsAfterAi.filter(
          (u) => u.side === 'enemy' && u.alive
        );
        const aliveAlliesAfterMs = nextUnitsAfterAi.filter(
          (u) => u.side === 'ally' && u.alive
        );
        const msRetreatedAi = shouldMothershipRetreatNow(
          nextUnitsAfterAi,
          nextPoolRemainingAfterAi
        );
        if (
          aliveEnemiesAfterMs.length === 0 ||
          aliveAlliesAfterMs.length === 0 ||
          msRetreatedAi
        ) {
          const won = msRetreatedAi || aliveEnemiesAfterMs.length === 0;
          set(
            finalizeBattleOutcome(
              state,
              {
                ...workingBattle,
                ...(nextRaidAi ? { raid: nextRaidAi } : {}),
                fleetEventPoolRemaining: nextPoolRemainingAfterAi,
                voice: nextVoice,
                ...(msRetreatedAi ? { mothershipRetreated: true } : {}),
              },
              nextUnitsAfterAi,
              won,
              false,
              nextLog,
              nextPopups,
              nextFx,
              nextExploded,
              nextEvents,
              nextTurnCounter
            )
          );
          return;
        }
        resolution.updatedUnits = nextUnitsAfterAi;
        workingBattle = {
          ...workingBattle,
          ...(nextRaidAi ? { raid: nextRaidAi } : {}),
          turnOrder: raidPostAi.turnOrder,
          ...(raidPostAi.enemySize !== undefined
            ? { enemySize: raidPostAi.enemySize }
            : {}),
          fleetEventPoolRemaining: nextPoolRemainingAfterAi,
        };

        // Reconcile upcoming units in current round by live Speed DESC
        const reconciledOrder = reconcileRemainingTurnOrder(
          workingBattle.turnOrder,
          workingBattle.activeTurnIndex,
          resolution.updatedUnits
        );
        const { nextIndex, wrappedRound } = findNextAliveTurnIndex(
          reconciledOrder,
          resolution.updatedUnits,
          workingBattle.activeTurnIndex
        );

        let finalUnits = resolution.updatedUnits;
        let nextTurnOrder = reconciledOrder;
        let finalTurnIndex = nextIndex;
        let nextCapitalDefense = workingBattle.capitalDefense;
        const nextRound = wrappedRound
          ? workingBattle.round + 1
          : workingBattle.round;
        let nextSnapshots = appendRoundSnapshot(
          workingBattle.roundSnapshots,
          workingBattle.round,
          resolution.updatedUnits
        );
        let nextPendingChiVien = workingBattle.pendingChiVien;
        let nextLifeInfo = workingBattle.lifeInfo;
        let nextChiVienBanner = workingBattle.chiVienBanner;
        let nextAllySize = workingBattle.allySize;
        let nextEnemySize = workingBattle.enemySize;
        if (wrappedRound) {
          finalUnits = clearRevealedFlags(resolution.updatedUnits);
          const capRes = onCapitalDefenseRoundStart(
            {
              units: finalUnits,
              capitalDefense: nextCapitalDefense,
              guardianPresent: workingBattle.guardianPresent,
              round: nextRound,
            },
            { round: nextRound, adminConfig: get().adminConfig }
          );
          finalUnits = capRes.units;
          nextCapitalDefense = capRes.capitalDefense;
          if (capRes.logs.length > 0) {
            nextLog = [...nextLog, ...capRes.logs];
          }
          if (capRes.events.length > 0) {
            nextEvents = [...nextEvents, ...capRes.events];
          }
          if (capRes.popups.length > 0) {
            nextPopups = [...nextPopups, ...capRes.popups];
          }
          const ovSync = syncGuardianOverlordModes(
            finalUnits,
            nextRound,
            get().adminConfig
          );
          finalUnits = ovSync.units;
          if (ovSync.logs.length > 0) {
            nextLog = [...nextLog, ...ovSync.logs];
          }
          const cvArr = applyChiVienArrivals(
            {
              units: finalUnits,
              pendingChiVien: nextPendingChiVien,
              lifeInfo: nextLifeInfo,
              allySize: nextAllySize,
              enemySize: nextEnemySize,
            },
            nextRound,
            get().adminConfig
          );
          finalUnits = cvArr.units;
          nextPendingChiVien = cvArr.pendingChiVien;
          nextLifeInfo = cvArr.lifeInfo;
          if (cvArr.chiVienBanner) {
            nextChiVienBanner = cvArr.chiVienBanner;
          }
          if (cvArr.logs.length > 0) {
            nextLog = [...nextLog, ...cvArr.logs];
          }
          if (cvArr.addedCount > 0) {
            nextAllySize = cvArr.allySize;
            nextEnemySize = cvArr.enemySize;
          }
          if (nextRaidAi) {
            const raidRs = onRaidRoundStart(
              { ...workingBattle, units: finalUnits, raid: nextRaidAi },
              nextRound,
              get().adminConfig
            );
            finalUnits = raidRs.units;
            nextRaidAi = raidRs.raid;
            if (raidRs.logs.length > 0) nextLog = [...nextLog, ...raidRs.logs];
            if (!skipVisualFx && raidRs.popups.length > 0) {
              nextPopups = [...nextPopups, ...raidRs.popups].slice(-18);
            }
            if (raidRs.events.length > 0) {
              nextEvents = [
                ...nextEvents,
                ...stampTurnEvents(raidRs.events, nextTurnCounter),
              ].slice(-5000);
            }
            if (raidRs.crashLost) {
              set(
                finalizeBattleOutcome(
                  state,
                  {
                    ...workingBattle,
                    round: nextRound,
                    raid: nextRaidAi,
                    voice: nextVoice,
                  },
                  finalUnits,
                  false,
                  false,
                  nextLog,
                  nextPopups,
                  nextFx,
                  nextExploded,
                  nextEvents,
                  nextTurnCounter
                )
              );
              return;
            }
          }
          nextTurnOrder = sortTurnOrder(finalUnits);
          const firstAliveIdx = nextTurnOrder.findIndex((id) =>
            finalUnits.some((u) => u.id === id && u.alive)
          );
          finalTurnIndex = Math.max(0, firstAliveIdx);
          nextSnapshots = appendRoundSnapshot(
            nextSnapshots,
            nextRound,
            finalUnits
          );
          const enrageLogs = buildEnrageActivationLogs(
            nextRound,
            get().adminConfig,
            nextLog
          );
          if (enrageLogs.length > 0) {
            nextLog = [...nextLog, ...enrageLogs];
          }
        }

        const nextWingmanChat = workingBattle.wingmanChat ?? null;

        const playerNext = finalUnits.find((u) => u.isPlayer);
        const validFrontEnemies = playerNext
          ? getValidEnemyTargets(finalUnits, playerNext, 'attack')
          : aliveEnemiesAfterMs;
        const currentTargetStillAlive = aliveEnemiesAfterMs.some(
          (e) => e.id === workingBattle.selectedTargetId
        );
        const currentAllyStillAlive = aliveAlliesAfterMs.some(
          (a) => a.id === workingBattle.selectedAllyTargetId
        );

        set({
          battle: {
            ...workingBattle,
            units: finalUnits,
            ...(nextRaidAi ? { raid: nextRaidAi } : {}),
            ...(nextAllySize !== undefined ? { allySize: nextAllySize } : {}),
            ...(nextEnemySize !== undefined ? { enemySize: nextEnemySize } : {}),
            ...(nextLifeInfo !== undefined ? { lifeInfo: nextLifeInfo } : {}),
            ...(nextPendingChiVien !== undefined
              ? { pendingChiVien: nextPendingChiVien }
              : {}),
            ...(nextChiVienBanner !== undefined
              ? { chiVienBanner: nextChiVienBanner }
              : {}),
            ...(nextCapitalDefense !== undefined
              ? { capitalDefense: nextCapitalDefense }
              : {}),
            voice: nextVoice,
            supplyByUnit: workingBattle.supplyByUnit,
            npcSupply: workingBattle.npcSupply,
            turnCounter: nextTurnCounter,
            log: nextLog,
            events: nextEvents,
            roundSnapshots: nextSnapshots,
            popups: nextPopups,
            fxEvents: nextFx,
            explodedUnitIds: nextExploded,
            wingmanChat: nextWingmanChat,
            turnOrder: nextTurnOrder,
            activeTurnIndex: finalTurnIndex,
            round: nextRound,
            selectedTargetId: currentTargetStillAlive
              ? workingBattle.selectedTargetId
              : validFrontEnemies[0]?.id ?? aliveEnemies[0]?.id ?? null,
            selectedAllyTargetId: currentAllyStillAlive
              ? workingBattle.selectedAllyTargetId
              : aliveAllies[0]?.id ?? null,
            turnStep2Used: 0,
            turnLockedSkillIds: [],
          },
        });
      },

      retreatBattle: () => {
        const state = get();
        const { battle } = state;
        if (!battle || battle.summary) return;
        const retreatLog = [
          ...battle.log,
          {
            id: `log_retreat_${Date.now()}`,
            round: battle.round,
            actorName: state.pilot.name || 'Vance',
            tag: 'SYSTEM' as const,
            templateKey: 'log.retreat' as const,
            params: { actor: state.pilot.name || 'Vance' },
          },
        ];
        set(
          finalizeBattleOutcome(
            state,
            battle,
            battle.units,
            false,
            true,
            retreatLog,
            [],
            [],
            []
          )
        );
      },

      skipEvent: (eventId) => {
        set((state) => ({
          pilot: skipEventForPilot(state.pilot, eventId),
          hasSaveData: true,
        }));
      },

      startRaid: (mk, mode, raidId = 'kemete') => {
        const state = get();
        if (state.battle && !state.battle.summary) {
          return { ok: false, reason: 'battle' };
        }
        const res = startRaidRun(state.pilot, mk, mode, state.adminConfig, {
          raidId,
        });
        if (res.ok) {
          set({
            pilot: res.pilot,
            hasSaveData: true,
          });
        }
        return res;
      },

      launchRaidStage: (raidId = 'kemete') => {
        const state = get();
        // An unfinished battle must end first, or a raid try could be thrown away for free
        if (state.battle && !state.battle.summary) return null;
        const battle = buildRaidStageBattleState({
          pilot: state.pilot,
          raidId,
          adminConfig: state.adminConfig,
        });
        if (!battle) return null;
        set({
          battle,
          screen: 'BATTLE',
          autoRepeatSession: null,
          autoRepeatToast: null,
        });
        return battle;
      },

      abandonRaid: (raidId = 'kemete') => {
        const state = get();
        const res = abandonRaidRun(settleLeftRaidBattle(state), state.adminConfig, { raidId });
        set({
          pilot: res.pilot,
          hasSaveData: true,
          ...(state.battle?.kind === 'raid' ? { battle: null, screen: 'HANGAR' } : {}),
        });
      },

      adminSetRaidMk: (mk, raidId = 'kemete') => {
        const state = get();
        const raidsCfg = sanitizeRaidsConfig(state.adminConfig.raids);
        const safeMk = Math.max(
          1,
          Math.min(raidsCfg.maxMk, Math.floor(Number.isFinite(mk) ? mk : 1))
        );
        const progress = getPilotRaidProgress(state.pilot, raidId);
        set({
          pilot: {
            ...state.pilot,
            raids: {
              ...(state.pilot.raids ?? {}),
              [raidId]: {
                ...progress,
                unlockedMk: safeMk,
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminSetRaidBar: (barPct, raidId = 'kemete') => {
        const state = get();
        const safeBar = Math.max(
          0,
          Math.min(100, Number.isFinite(barPct) ? barPct : 0)
        );
        const progress = getPilotRaidProgress(state.pilot, raidId);
        set({
          pilot: {
            ...state.pilot,
            raids: {
              ...(state.pilot.raids ?? {}),
              [raidId]: {
                ...progress,
                barPct: safeBar,
              },
            },
          },
          hasSaveData: true,
        });
      },

      forceWinBattle: () => {
        const state = get();
        const { battle } = state;
        if (!battle || battle.summary) return;
        const defeatedEnemies = battle.units.map((u) =>
          u.side === 'enemy'
            ? {
                ...u,
                hp: 0,
                shield: 0,
                alive: false,
                animState: 'destroyed' as const,
              }
            : u
        );
        set(
          finalizeBattleOutcome(
            state,
            battle,
            defeatedEnemies,
            true,
            false,
            battle.log,
            [],
            [],
            []
          )
        );
      },

      clearExpiredPopups: (ids) => {
        const { battle } = get();
        if (!battle || ids.length === 0) return;
        const idSet = new Set(ids);
        set({
          battle: {
            ...battle,
            popups: battle.popups.filter((p) => !idSet.has(p.id)),
          },
        });
      },

      clearExpiredFx: (ids) => {
        const { battle } = get();
        if (!battle || ids.length === 0) return;
        const idSet = new Set(ids);
        set({
          battle: {
            ...battle,
            fxEvents: battle.fxEvents.filter((f) => !idSet.has(f.id)),
          },
        });
      },

      clearExplodedUnits: (ids) => {
        const { battle } = get();
        if (!battle || ids.length === 0) return;
        const idSet = new Set(ids);
        set({
          battle: {
            ...battle,
            explodedUnitIds: battle.explodedUnitIds.filter(
              (uid) => !idSet.has(uid)
            ),
          },
        });
      },

      clearWingmanChat: () => {
        const { battle } = get();
        if (!battle || !battle.wingmanChat) return;
        set({
          battle: {
            ...battle,
            wingmanChat: null,
          },
        });
      },

      returnToHangar: () => {
        soundFx.playClick();
        set((state) => {
          const settled = settleLeftRaidBattle(state);
          let released = state.battle?.forceRef
            ? releaseBaseGear(settled, state.battle.forceRef)
            : settled;
          if (state.battle && !state.battle.summary) {
            const exitFleetIds = Array.from(
              new Set(
                state.battle.units
                  .map((u) => (u.forceGroup === 'fleet' ? u.fleetId : undefined))
                  .filter((id): id is string => Boolean(id))
              )
            );
            if (exitFleetIds.length > 0) {
              released = settlePostBattleFleetLosses(
                released,
                [],
                Math.max(0, Math.floor(state.pilot.worldClock?.worldDay ?? 0)),
                state.adminConfig,
                exitFleetIds,
                state.battle.sectorId
              ).pilot;
            }
          }
          return {
            ...(released !== state.pilot ? { pilot: released } : {}),
            battle: null,
            screen: 'HANGAR',
            activeTab: 'map',
            hubLastTab: { ...state.hubLastTab, map: 'map' },
            autoRepeatSession: null,
            autoRepeatToast: null,
          };
        });
      },

      toggleMute: () => {
        const nextMuted = !get().muted;
        soundFx.setMuted(nextMuted);
        if (!nextMuted) soundFx.playClick();
        set({ muted: nextMuted });
      },

      setBattleSpeed: (battleSpeed) => {
        if (!isValidBattleSpeed(battleSpeed)) return;
        soundFx.playClick();
        writeDeviceBattleSpeed(battleSpeed);
        set({ battleSpeed });
      },

      toggleSkipAnimations: () => {
        soundFx.playClick();
        set((state) => ({ skipAnimations: !state.skipAnimations }));
      },

      setBattleViewMode: (battleViewMode) => {
        soundFx.playClick();
        set({ battleViewMode });
      },

      // ---- ADMIN CP ACTIONS ----
      unlockAdminMode: (openPanel = false) => {
        if (!ENABLE_ADMIN_CP || !canAccessAdminCp()) return;
        if (!isPublicBuild()) {
          writePersistedAdminUnlock(true);
        }
        set((state) => ({
          adminUnlocked: true,
          adminPanelOpen: openPanel ? true : state.adminPanelOpen,
        }));
      },

      setAdminPanelOpen: (adminPanelOpen) => {
        if (adminPanelOpen && (!ENABLE_ADMIN_CP || !canAccessAdminCp())) return;
        set({ adminPanelOpen });
      },

      toggleAdminPanel: () => {
        if (!ENABLE_ADMIN_CP || !canAccessAdminCp()) return;
        if (!isPublicBuild()) {
          writePersistedAdminUnlock(true);
        }
        set((state) => ({
          adminUnlocked: true,
          adminPanelOpen: !state.adminPanelOpen,
        }));
      },

      adminSetGearLevel: (level, gearId) => {
        const state = get();
        const clamped = Math.max(
          1,
          Math.min(getMaxLevel(), Math.floor(level) || 1)
        );
        const id = gearId ?? state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        if (!gear) return;
        const totalForLevel = getTotalAvailablePointsForLevel(clamped);
        const spent = Object.values(gear.allocatedPoints).reduce(
          (a, b) => a + b,
          0
        );
        const unspent = Math.max(0, totalForLevel - spent);
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [id]: {
                ...gear,
                level: clamped,
                exp: 0,
                unspentPoints: unspent,
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminAddGearExp: (amount, gearId) => {
        const state = get();
        const id = gearId ?? state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        if (!gear) return;
        const res = applyExpToGear(gear, Math.max(0, Math.floor(amount) || 0));
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [id]: res.updatedGear,
            },
          },
          hasSaveData: true,
        });
      },

      adminSetGearUnspentPoints: (points, gearId) => {
        const state = get();
        const id = gearId ?? state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        if (!gear) return;
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [id]: {
                ...gear,
                unspentPoints: Math.max(0, Math.floor(points) || 0),
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminAddGearUnspentPoints: (delta, gearId) => {
        const state = get();
        const id = gearId ?? state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        if (!gear) return;
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [id]: {
                ...gear,
                unspentPoints: Math.max(
                  0,
                  gear.unspentPoints + (Math.floor(delta) || 0)
                ),
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminResetGearAllocation: (gearId) => {
        const state = get();
        const id = gearId ?? state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        if (!gear) return;
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [id]: {
                ...gear,
                allocatedPoints: { ...EMPTY_STAT_BLOCK },
                unspentPoints: getTotalAvailablePointsForLevel(gear.level),
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminSetCredits: (amount) => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            credits: Math.max(0, Math.floor(amount) || 0),
          },
          hasSaveData: true,
        }));
      },

      adminAddCredits: (delta) => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            credits: Math.max(
              0,
              state.pilot.credits + (Math.floor(delta) || 0)
            ),
          },
          hasSaveData: true,
        }));
      },

      adminSetWarPoints: (amount) => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            warPoints: Math.max(0, Math.floor(amount) || 0),
          },
          hasSaveData: true,
        }));
      },

      adminAddWarPoints: (delta) => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            warPoints: Math.max(
              0,
              state.pilot.warPoints + (Math.floor(delta) || 0)
            ),
          },
          hasSaveData: true,
        }));
      },

      adminGenerateItems: (slot, tier, rarity, quantity, options) => {
        if (slot === 'module') return 0;
        const count = Math.max(1, Math.min(200, Math.floor(quantity) || 1));
        const generated: ItemInstance[] = [];
        const now = Date.now();
        for (let i = 0; i < count; i++) {
          generated.push(
            generateItemInstance({
              slot,
              tier: Math.max(1, Math.min(4, tier)),
              rarity,
              requiredLevel: options?.requiredLevel,
              rollQuality: options?.rollQuality,
              isNew: true,
              obtainedAt: now + i,
            })
          );
        }
        set((state) => ({
          pilot: {
            ...state.pilot,
            inventory: [...generated, ...state.pilot.inventory],
          },
          hasSaveData: true,
        }));
        return generated.length;
      },

      adminDeleteItems: (mode, filter) => {
        const state = get();
        let removed = 0;
        const remaining = state.pilot.inventory.filter((it) => {
          // Never delete equipped or locked items
          if (getItemEquippedByGear(state.pilot.gears, it.instanceId) !== null) {
            return true;
          }
          if (it.locked) return true;
          if (mode === 'all_unequipped') {
            removed += 1;
            return false;
          }
          const matchesRarity =
            filter?.maxRarity == null ||
            RARITY_RANK[it.rarity] <= RARITY_RANK[filter.maxRarity];
          const matchesTier =
            filter?.maxTier == null || it.tier <= filter.maxTier;
          if (matchesRarity && matchesTier) {
            removed += 1;
            return false;
          }
          return true;
        });

        set({
          pilot: {
            ...state.pilot,
            inventory: remaining,
          },
          hasSaveData: true,
        });
        return removed;
      },

      adminFillInventory: (count) => {
        const state = get();
        const safeCount = Math.max(1, Math.min(250, Math.floor(count) || 100));
        const rarities: ItemRarity[] = [
          'common',
          'uncommon',
          'rare',
          'epic',
          'legendary',
        ];
        const activeGear = state.pilot.gears[state.pilot.activeGearId];
        const generated: ItemInstance[] = [];
        const now = Date.now();
        for (let i = 0; i < safeCount; i++) {
          const slot = EQUIPMENT_SLOTS[i % EQUIPMENT_SLOTS.length];
          const tier = ((i % 4) + 1) as 1 | 2 | 3 | 4;
          const rarity = rarities[i % rarities.length];
          generated.push(
            generateItemInstance({
              slot,
              tier,
              rarity,
              requiredLevel: Math.max(
                1,
                Math.min(getMaxLevel(), activeGear.level + (i % 5) - 2)
              ),
              isNew: i < 12,
              obtainedAt: now + i,
            })
          );
        }
        set({
          pilot: {
            ...state.pilot,
            inventory: [...generated, ...state.pilot.inventory],
          },
          hasSaveData: true,
        });
        return generated.length;
      },

      adminRestockShopNow: () => {
        const state = get();
        const activeGear = state.pilot.gears[state.pilot.activeGearId];
        const maxLevel = getMaxGearLevel(state.pilot);
        const nextSupplyStock = generateSupplyShopStock(
          maxLevel,
          state.adminConfig,
          SUPPLY_TEMPLATES
        );
        const nextSupplyStockWp = generateSupplyShopStockWp(
          maxLevel,
          state.adminConfig,
          nextSupplyStock.length,
          SUPPLY_TEMPLATES
        );
        const nextVoucherStockWp = rollVoucherShopStockWp(state.adminConfig);
        const nextValueCardStockCredit = rollValueCardStock(
          'credit',
          state.adminConfig,
          state.adminConfig
        );
        const nextValueCardStockWp = rollValueCardStock(
          'wp',
          state.adminConfig,
          state.adminConfig
        );
        const nextCardStocks = rollCardShopStocks(
          state.pilot.ownedOpeningCards,
          state.adminConfig
        );
        const nextCrateWpStock = rollCrateShopStockWp(state.adminConfig);
        const nextCrateCreditStock = rollCrateShopStockCredit(state.adminConfig);
        set({
          shopStock: generateCategorizedShopStock(
            activeGear.level,
            buildShopOptionsFromState(state.pilot, state.adminConfig)
          ),
          supplyShopStock: nextSupplyStock,
          supplyShopStockWp: nextSupplyStockWp,
          voucherShopStockWp: nextVoucherStockWp,
          valueCardStockCredit: nextValueCardStockCredit,
          valueCardStockWp: nextValueCardStockWp,
          cardShopStockWp: nextCardStocks.cardShopStockWp,
          cardChestStockWp: nextCardStocks.cardChestStockWp,
          crateShopStockWp: nextCrateWpStock,
          crateShopStockCredit: nextCrateCreditStock,
          blackMarketOffer: rollBlackMarketMedalOffer(state.adminConfig),
          supplyShopRefresh: { used: 0 },
          wpMarketOffers: generateWpMarketOffers({
            shipyardBonus: hasOperationalShipyard(state.pilot),
            adminConfig: state.adminConfig,
          }),
          battlesUntilRestock: SHOP_STOCK_CONFIG.restockEveryNBattles,
          hasSaveData: true,
        });
      },

      adminRerollCardShopNow: () => {
        const state = get();
        const next = rollCardShopStocks(
          state.pilot.ownedOpeningCards,
          state.adminConfig
        );
        set({
          cardShopStockWp: next.cardShopStockWp,
          cardChestStockWp: next.cardChestStockWp,
          hasSaveData: true,
        });
        return next.cardShopStockWp;
      },

      adminForceAddShopItem: ({ templateId, slot, tier, rarity }) => {
        const state = get();
        const item = generateItemInstance({
          templateId,
          slot,
          tier: Math.max(1, Math.min(4, tier)),
          rarity,
        });
        const listing: ShopItemListing = {
          ...item,
          price: Math.max(
            40,
            Math.round(item.price * (state.adminConfig.shopPriceMultiplier || 1))
          ),
          soldOut: false,
        };
        set({
          shopStock: [listing, ...state.shopStock],
          hasSaveData: true,
        });
      },

      adminUnlockAllSkillsForGear: (gearId, maxLevel = true) => {
        const state = get();
        const id = gearId ?? state.pilot.activeGearId;
        const gear = state.pilot.gears[id];
        if (!gear) return;
        const allowed = getSkillsForClass(id, state.adminConfig);
        const nextLevels: Record<string, number> = { ...gear.skillLevels };
        const effectiveCap = getEffectiveSkillMaxLevel(state.adminConfig);
        const targetLv = maxLevel ? effectiveCap : 1;
        for (const sk of allowed) {
          nextLevels[sk.id] = Math.max(nextLevels[sk.id] ?? 0, targetLv);
        }
        const activeBar = [...gear.equippedSkillBar];
        for (const sk of allowed) {
          if (sk.category !== 'passive' && !activeBar.includes(sk.id) && activeBar.length < 6) {
            activeBar.push(sk.id);
          }
        }
        const passiveSlotCap = getUnlockedPassiveSlots(
          gear.level,
          state.adminConfig.passiveSlots
        );
        const nextPassives = Array.isArray(gear.equippedPassives)
          ? [...gear.equippedPassives]
          : [];
        for (const sk of allowed) {
          if (
            sk.category === 'passive' &&
            !nextPassives.includes(sk.id) &&
            nextPassives.length < passiveSlotCap
          ) {
            nextPassives.push(sk.id);
          }
        }
        set({
          pilot: {
            ...state.pilot,
            gears: {
              ...state.pilot.gears,
              [id]: {
                ...gear,
                skillLevels: nextLevels,
                equippedSkillBar: activeBar,
                equippedPassives: nextPassives,
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminGrantAllOpeningCards: () => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            ownedOpeningCards: getOpeningCardsList(state.adminConfig).map(
              (c) => c.id
            ),
          },
          cardShopStockWp: [],
          cardChestStockWp: [],
          hasSaveData: true,
        }));
      },

      adminResetBattleCooldowns: () => {
        const { battle } = get();
        if (!battle || battle.summary) return;
        set({
          battle: {
            ...battle,
            units: battle.units.map((u) =>
              u.isPlayer
                ? {
                    ...u,
                    skillCooldowns: {},
                    usedOnceSkills: [],
                    sp: u.derived.maxSp,
                  }
                : u
            ),
          },
        });
      },

      adminSkipBattleToRound: (targetRound) => {
        const { battle } = get();
        if (!battle || battle.summary) return;
        const safeRound = Math.max(1, Math.min(999, Math.floor(targetRound) || 1));
        set({
          battle: {
            ...battle,
            round: safeRound,
          },
        });
      },

      adminSetCampaignMonth: (month) => {
        const safeMonth = Math.max(1, Math.min(999, Math.floor(month) || 1));
        set((state) => ({
          pilot: {
            ...state.pilot,
            campaignMonth: safeMonth,
          },
          hasSaveData: true,
        }));
      },

      adminSetBaseFaction: (sectorId, faction) => {
        const state = get();
        const existing = state.pilot.baseStates[sectorId];
        if (!existing) return;
        const nextCaptured =
          faction === 'allied'
            ? Array.from(new Set([...state.pilot.capturedSectorIds, sectorId]))
            : state.pilot.capturedSectorIds.filter((id) => id !== sectorId);
        const nextUnlocked =
          faction === 'allied'
            ? Array.from(new Set([...state.pilot.unlockedSectorIds, sectorId]))
            : state.pilot.unlockedSectorIds;
        const { buffs: _clearedBuffs, ...existingWithoutBuffs } = existing;
        set({
          pilot: {
            ...state.pilot,
            capturedSectorIds: nextCaptured,
            unlockedSectorIds: nextUnlocked,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: {
                ...(existing.faction !== faction
                  ? existingWithoutBuffs
                  : existing),
                faction,
                status: 'operational',
                repairMonthsRemaining: 0,
                underAttack: false,
                attackCountdownMonths: 0,
                attackFromSectorId: null,
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminTriggerEnemyAttack: (sectorId) => {
        const state = get();
        const existing = state.pilot.baseStates[sectorId];
        if (!existing) return;
        const mapNodes = getMapNodes();
        const hostileSource =
          mapNodes.find(
            (s) => state.pilot.baseStates[s.id]?.faction === 'hostile'
          )?.id ??
          mapNodes[mapNodes.length - 1]?.id ??
          getDefaultSelectedNodeId();
        set({
          pilot: {
            ...state.pilot,
            baseStates: {
              ...state.pilot.baseStates,
              [sectorId]: {
                ...existing,
                faction: 'allied',
                underAttack: true,
                attackCountdownMonths: 2,
                attackFromSectorId: hostileSource,
              },
            },
          },
          hasSaveData: true,
        });
      },

      adminSpawnPirateIncident: () => {
        const state = get();
        const cfg = sanitizePiratesConfig(state.adminConfig.pirates);
        if (!cfg.enabled) return false;
        const month = Math.max(1, Math.floor(state.pilot.campaignMonth || 1));
        const active = sanitizePirateIncidents(
          state.pilot.pirateIncidents,
          month,
          cfg
        );
        if (active.length >= cfg.maxActive) return false;
        const spawned = rollIncident(
          { ...state.pilot, pirateIncidents: active },
          cfg
        );
        if (!spawned) return false;
        set({
          pilot: {
            ...state.pilot,
            pirateIncidents: [...active, spawned],
          },
          hasSaveData: true,
        });
        return true;
      },

      adminClearPirateIncidents: () => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            pirateIncidents: [],
          },
          hasSaveData: true,
        }));
      },

      adminRemovePirateIncident: (incidentId) => {
        set((state) => ({
          pilot: clearPirateIncidentById(state.pilot, incidentId),
          hasSaveData: true,
        }));
      },

      adminRefillAllSectorSupply: () => {
        set((state) => {
          const { sectorSupply: _dropped, ...pilotRest } = state.pilot;
          return {
            pilot: pilotRest,
            hasSaveData: true,
          };
        });
      },

      adminResetAllBaseSiege: () => {
        set((state) => ({
          pilot: resetAllBaseSiegePools(
            state.pilot,
            state.adminConfig.baseSiege,
            state.adminConfig.baseLife,
            state.adminConfig.baseTypes
          ),
          hasSaveData: true,
        }));
      },

      adminUnlockAllGears: () => {
        set((state) => {
          const nextGears = { ...state.pilot.gears };
          const newlyUnlocked: MechClassId[] = [];
          for (const cls of MECH_CLASS_LIST) {
            if (!nextGears[cls.id].owned) {
              newlyUnlocked.push(cls.id);
            }
            nextGears[cls.id] = { ...nextGears[cls.id], owned: true };
          }
          let nextPilot: PilotAccount = {
            ...state.pilot,
            gears: nextGears,
          };
          for (const clsId of newlyUnlocked) {
            nextPilot = grantStarterSetToGear(
              nextPilot,
              clsId,
              state.adminConfig.starterSet
            ).pilot;
            nextPilot = grantStarterEventPack(
              nextPilot,
              state.adminConfig.starterEvent,
              clsId,
              { voucherCfgOrAdmin: state.adminConfig }
            ).pilot;
          }
          return {
            pilot: nextPilot,
            hasSaveData: true,
          };
        });
      },

      adminGrantStarterEventNow: () => {
        let grantedCount = 0;
        set((state) => {
          const res = grantStarterEventPack(
            state.pilot,
            state.adminConfig.starterEvent,
            state.pilot.activeGearId,
            { force: true, voucherCfgOrAdmin: state.adminConfig }
          );
          grantedCount = res.granted.length;
          if (res.granted.length === 0) return {};
          soundFx.playConfirm();
          return {
            pilot: res.pilot,
            hasSaveData: true,
          };
        });
        return grantedCount;
      },

      adminResetStarterEventGranted: () => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            starterEventGranted: [],
          },
          hasSaveData: true,
        }));
      },

      adminUnlockAllSectors: () => {
        set((state) => ({
          pilot: {
            ...state.pilot,
            unlockedSectorIds: getMapNodes().map((s) => s.id),
          },
          hasSaveData: true,
        }));
      },

      adminApplyStarterToEmptySlots: () => {
        let filledCount = 0;
        set((state) => {
          const starterCfg = sanitizeStarterSetConfig(state.adminConfig.starterSet);
          if (!starterCfg.enabled) {
            return {};
          }
          const res = fillEmptyStarterSlotsForPilot(state.pilot, starterCfg);
          filledCount = res.filledCount;
          if (res.filledCount === 0) return {};
          return {
            pilot: res.pilot,
            hasSaveData: true,
          };
        });
        return filledCount;
      },

      applyMapPack: (pack) => {
        const state = get();
        if (isBattleActive(state)) {
          return {
            ok: false,
            reason: 'in_battle',
            nodes: getMapNodes().length,
            lanes: MAP_LANES.length,
          };
        }
        if (state.autoRepeatSession?.active) {
          return {
            ok: false,
            reason: 'auto_repeat_active',
            nodes: getMapNodes().length,
            lanes: MAP_LANES.length,
          };
        }

        let validated: MapPackDefinition | null = null;
        if (pack !== null) {
          validated = validateMapPack(pack);
          if (!validated) {
            return {
              ok: false,
              reason: 'invalid_pack',
              nodes: getMapNodes().length,
              lanes: MAP_LANES.length,
            };
          }
        }

        const nextActiveMap = setActiveMapPack(validated);
        const nextBaseStates = createInitialBaseStates();
        const nextUnlocked = visibleNodeIds({
          baseStates: nextBaseStates,
          unlockedSectorIds: [],
        });

        const nextEnemyFaction = initEnemyFactionState({
          seed: nextActiveMap.worldSeed ?? nextActiveMap.mapId,
          baseStates: nextBaseStates,
          nationCfg: state.adminConfig?.nation,
          customName: nextActiveMap.enemyFactionName,
          month: 1,
        });
        let nextPilot: PilotAccount = {
          ...state.pilot,
          baseStates: nextBaseStates,
          unlockedSectorIds: nextUnlocked,
          capturedSectorIds: [],
          activeBonusMission: null,
          hiredWingman: null,
          pirateIncidents: [],
          sectorSupply: undefined,
          campaignMonth: 1,
          worldClock: resetWorldClock(),
          enemyFaction: nextEnemyFaction,
          enemyManagers: undefined,
          fleets: createInitialPilotFleets(
            { baseStates: nextBaseStates },
            state.adminConfig?.fleets
          ),
          admirals: undefined,
          commanderDebt: undefined,
          cmdrEscortOrder: undefined,
          cmdrNationSharePct: undefined,
        };
        nextPilot = ensureCommanderEscortInit(
          nextPilot,
          state.adminConfig?.fleets
        );
        nextPilot = ensureStartingFleetAdmirals(nextPilot, state.adminConfig);
        if (state.adminConfig?.nation?.switches?.enemyManagers) {
          nextPilot = syncEnemyManagers(
            nextPilot,
            state.adminConfig.nation,
            state.adminConfig.baseLife,
            nextActiveMap.worldSeed ?? nextActiveMap.mapId
          ).pilot;
        }
        if (state.adminConfig?.nation?.switches?.enemyLeaders) {
          nextPilot = refreshBaseEffects(nextPilot, state.adminConfig);
        }

        soundFx.playConfirm();
        set({
          pilot: nextPilot,
          selectedSectorId: nextActiveMap.defaultSelectedNodeId,
          adminConfig: {
            ...state.adminConfig,
            mapPack: validated,
          },
          hasSaveData: true,
        });

        return {
          ok: true,
          nodes: nextActiveMap.nodes.length,
          lanes: nextActiveMap.lanes.length,
        };
      },

      applyWorldAndResetProgress: (pack) => {
        const state = get();
        if (isBattleActive(state)) {
          return {
            ok: false,
            reason: 'in_battle',
            nodes: getMapNodes().length,
            lanes: MAP_LANES.length,
          };
        }
        if (state.autoRepeatSession?.active) {
          return {
            ok: false,
            reason: 'auto_repeat_active',
            nodes: getMapNodes().length,
            lanes: MAP_LANES.length,
          };
        }

        let validated: MapPackDefinition | null = null;
        if (pack !== null) {
          validated = validateMapPack(pack);
          if (!validated) {
            return {
              ok: false,
              reason: 'invalid_pack',
              nodes: getMapNodes().length,
              lanes: MAP_LANES.length,
            };
          }
        }

        const nextActiveMap = setActiveMapPack(validated);
        const pilotName = state.pilot.name?.trim() || 'Vance';
        const starterClassId = state.pilot.activeGearId ?? 'striker';
        const fresh = createFreshCampaignState(
          pilotName,
          starterClassId,
          Math.random,
          state.adminConfig?.starterSet,
          state.adminConfig?.starterEvent,
          state.adminConfig?.vouchers,
          state.adminConfig?.crateShop,
          state.adminConfig?.nation
        );
        const nextAdminConfig: AdminConfig = {
          ...state.adminConfig,
          mapPack: validated,
        };
        setRuntimeMaxLevel(nextAdminConfig.maxLevel);
        const initCfg = sanitizeNationInitConfig(nextAdminConfig.nation?.init);
        const freshEnemyFaction = {
          ...initEnemyFactionState({
            seed: nextActiveMap.worldSeed ?? nextActiveMap.mapId,
            baseStates: fresh.pilot.baseStates,
            nationCfg: nextAdminConfig.nation,
            customName: nextActiveMap.enemyFactionName,
            month: 1,
          }),
          ...(initCfg.enabled
            ? { fundCr: initCfg.nationCr, fundWp: initCfg.nationWp }
            : {}),
        };
        let nextFreshPilot: PilotAccount = {
          ...fresh.pilot,
          enemyFaction: freshEnemyFaction,
          fleets: createInitialPilotFleets(
            fresh.pilot,
            nextAdminConfig.fleets
          ),
          admirals: undefined,
          commanderDebt: undefined,
          cmdrEscortOrder: undefined,
          cmdrNationSharePct: undefined,
        };
        nextFreshPilot = ensureCommanderEscortInit(
          nextFreshPilot,
          nextAdminConfig.fleets
        );
        nextFreshPilot = ensureStartingFleetAdmirals(
          nextFreshPilot,
          nextAdminConfig
        );
        if (nextAdminConfig.nation?.switches?.enemyManagers) {
          nextFreshPilot = syncEnemyManagers(
            nextFreshPilot,
            nextAdminConfig.nation,
            nextAdminConfig.baseLife,
            nextActiveMap.worldSeed ?? nextActiveMap.mapId
          ).pilot;
        }
        if (nextAdminConfig.nation?.switches?.enemyLeaders) {
          nextFreshPilot = refreshBaseEffects(nextFreshPilot, nextAdminConfig);
        }

        soundFx.playConfirm();
        set({
          pilot: nextFreshPilot,
          shopStock: fresh.shopStock,
          supplyShopStock: fresh.supplyShopStock ?? [],
          supplyShopStockWp: fresh.supplyShopStockWp ?? [],
          voucherShopStockWp: fresh.voucherShopStockWp ?? [],
          valueCardStockCredit: fresh.valueCardStockCredit ?? [],
          valueCardStockWp: fresh.valueCardStockWp ?? [],
          ...rollCardShopStocks(
            fresh.pilot.ownedOpeningCards,
            nextAdminConfig
          ),
          crateShopStockWp: fresh.crateShopStockWp ?? [],
          crateShopStockCredit: fresh.crateShopStockCredit ?? [],
          blackMarketOffer: rollBlackMarketMedalOffer(nextAdminConfig),
          supplyShopRefresh: fresh.supplyShopRefresh ?? { used: 0 },
          wpMarketOffers: fresh.wpMarketOffers,
          battlesUntilRestock: fresh.battlesUntilRestock,
          inventoryFilterState: fresh.inventoryFilterState,
          quickSellConfig: fresh.quickSellConfig,
          selectedSectorId: nextActiveMap.defaultSelectedNodeId,
          adminConfig: nextAdminConfig,
          language: state.language,
          muted: state.muted,
          battleSpeed: state.battleSpeed,
          skipAnimations: state.skipAnimations,
          battleViewMode: state.battleViewMode,
          autoRepeatDefeatRule: state.autoRepeatDefeatRule,
          autoRepeatDefeatStreakLimit: state.autoRepeatDefeatStreakLimit,
          autoRepeatStopOnDefeat: state.autoRepeatStopOnDefeat,
          hasSaveData: true,
          battle: null,
          screen: state.screen === 'TITLE' ? 'HANGAR' : state.screen,
          activeTab: 'map',
          shopSubTab: 'buy',
          autoRepeatSession: null,
          autoRepeatToast: null,
          battleLaunchToast: null,
          quickSellUndo: null,
          autoEquipUndo: null,
        });

        return {
          ok: true,
          nodes: nextActiveMap.nodes.length,
          lanes: nextActiveMap.lanes.length,
        };
      },

      adminGiveSkillChest: (kind, qty = 1) => {
        const state = get();
        const stackCap = getSupplyStackCap(state.adminConfig);
        const safeQty = Math.max(
          1,
          Math.min(stackCap, Math.round(Number.isFinite(qty) ? qty : 1))
        );
        const prevOwned = getSkillCardChestOwnedCount(
          state.pilot.consumables,
          kind
        );
        const nextConsumables = grantSkillCardChest(
          state.pilot.consumables ?? [],
          kind,
          safeQty,
          stackCap
        );
        const nextOwned = getSkillCardChestOwnedCount(nextConsumables, kind);
        const added = Math.max(0, nextOwned - prevOwned);
        const lost = Math.max(0, safeQty - added);
        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            consumables: nextConsumables,
          },
          hasSaveData: true,
        });
        return {
          ok: true,
          kind:
            kind === 'active'
              ? 'skill_chest_active'
              : 'skill_chest_passive',
          added,
          lost,
        };
      },

      adminGiveSupply: (target, qty) => {
        const state = get();
        const stackCap = getSupplyStackCap(state.adminConfig);
        const safeQty = Math.max(
          1,
          Math.min(stackCap, Math.round(Number.isFinite(qty) ? qty : 1))
        );
        if (target === 'supply_crate') {
          const res = addSupplyCrateToConsumables(
            state.pilot.consumables ?? [],
            safeQty,
            stackCap
          );
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              consumables: res.consumables,
            },
            hasSaveData: true,
          });
          return {
            ok: true,
            kind: 'supply_crate',
            added: res.added,
            lost: res.lost,
          };
        }

        let resolvedTemplateId: string | null = null;
        if (target === 'random_supply') {
          const cfg = sanitizeSupplyRewardsConfig(
            state.adminConfig.supplyRewards
          );
          const maxGearLevel = getPilotMaxGearLevel(state.pilot);
          const rolled =
            rollSupplyReward(
              maxGearLevel,
              {
                minTier: cfg.minTier,
                maxTier: cfg.maxTier,
                qtyMin: safeQty,
                qtyMax: safeQty,
              },
              Math.random
            ) ??
            rollSupplyReward(
              maxGearLevel,
              {
                minTier: 1,
                maxTier: 5,
                qtyMin: safeQty,
                qtyMax: safeQty,
              },
              Math.random
            );
          resolvedTemplateId = rolled?.templateId ?? null;
        } else if (getSupplyTemplateById(target)) {
          resolvedTemplateId = target;
        }

        if (!resolvedTemplateId) {
          return {
            ok: false,
            kind: 'battle_supply',
            added: 0,
            lost: 0,
          };
        }

        const res = addSupplyWithOverflow(
          state.pilot.consumables ?? [],
          resolvedTemplateId,
          safeQty,
          stackCap
        );
        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            consumables: res.consumables,
          },
          hasSaveData: true,
        });
        return {
          ok: true,
          kind: 'battle_supply',
          templateId: resolvedTemplateId,
          added: res.added,
          lost: res.lost,
        };
      },

      adminGiveBuffCard: (cardId, qty) => {
        const parsed = parseBuffCardId(cardId);
        const amount = Math.max(
          1,
          Math.min(999, Math.floor(Number(qty) || 1))
        );
        if (!parsed) return { ok: false };
        const normalizedId = getBuffCardId(parsed.kind, parsed.tier);
        set((state) => ({
          pilot: grantBuffCardToPilot(state.pilot, normalizedId, amount),
          hasSaveData: true,
        }));
        soundFx.playConfirm();
        return { ok: true, cardId: normalizedId, qty: amount };
      },

      adminGrantRookieBoostCards: (count) => {
        const state = get();
        const res = grantRookieBoostCardsToPilot(state.pilot, count);
        if (!res.changed) {
          return { ok: false, added: 0 };
        }
        soundFx.playConfirm();
        set({
          pilot: res.pilot,
          hasSaveData: true,
          systemToastQueue: appendSystemBanner(
            state.systemToastQueue,
            ROOKIE_BOOST_BANNER_MSG
          ),
        });
        return { ok: true, added: res.cardsAdded };
      },

      adminGrantGuardianReward: (multiplier) => {
        const state = get();
        const res = grantGuardianReward(
          state.pilot,
          state.adminConfig.capitalGuardian,
          multiplier,
          Math.random,
          state.adminConfig
        );
        set({ pilot: res.pilot });
        return res;
      },

      adminGrantBoxItem: (itemId, qty) => {
        const state = get();
        const trimmed = typeof itemId === 'string' ? itemId.trim() : '';
        const cleanQty = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
        if (!trimmed || cleanQty <= 0) {
          return { ok: false, added: 0 };
        }

        const cardDef = getCardDef(trimmed);
        if (cardDef && cardDef.kind === 'wp') {
          const prevQty = state.pilot.cards?.[cardDef.id] ?? 0;
          const nextCards = addOwnedCard(
            state.pilot.cards ?? {},
            cardDef.id,
            cleanQty
          );
          const added = Math.max(
            0,
            (nextCards[cardDef.id] ?? 0) - prevQty
          );
          if (added <= 0) {
            return { ok: false, kind: 'card_wp', itemId: cardDef.id, added: 0 };
          }
          soundFx.playConfirm();
          set({
            pilot: {
              ...state.pilot,
              cards: nextCards,
            },
            hasSaveData: true,
          });
          return { ok: true, kind: 'card_wp', itemId: cardDef.id, added };
        }

        const boxCfg = sanitizeMysteryBoxesConfig(state.adminConfig.mysteryBoxes);
        const row = boxCfg.rows.find((r) => r.id === trimmed);
        if (!row) {
          return { ok: false, added: 0 };
        }

        const grantRes = grantMysteryBox(
          state.pilot.consumables ?? [],
          row.id,
          cleanQty
        );
        if (grantRes.added <= 0) {
          return { ok: false, kind: 'mystery_box', itemId: row.id, added: 0 };
        }
        soundFx.playConfirm();
        set({
          pilot: {
            ...state.pilot,
            consumables: grantRes.consumables,
          },
          hasSaveData: true,
        });
        return {
          ok: true,
          kind: 'mystery_box',
          itemId: row.id,
          added: grantRes.added,
        };
      },

      adminUpdateConfig: (patch) => {
        set((state) => {
          const nextFormation = patch.formation
            ? sanitizeFormationConfig(patch.formation)
            : state.adminConfig.formation;
          const nextAutoEquip = patch.autoEquip
            ? sanitizeAutoEquipConfig(patch.autoEquip)
            : sanitizeAutoEquipConfig(state.adminConfig.autoEquip);
          const nextStarterSet = patch.starterSet
            ? sanitizeStarterSetConfig(patch.starterSet)
            : sanitizeStarterSetConfig(state.adminConfig.starterSet);
          const nextStatusDefaults =
            patch.statusDisplayDefaults !== undefined
              ? sanitizeStatusDisplayDefaults(patch.statusDisplayDefaults)
              : sanitizeStatusDisplayDefaults(
                  state.adminConfig.statusDisplayDefaults
                );
          const nextPirates =
            patch.pirates !== undefined
              ? sanitizePiratesConfig(patch.pirates)
              : sanitizePiratesConfig(state.adminConfig.pirates);
          const nextSpEconomy =
            patch.spEconomy !== undefined
              ? sanitizeSpEconomyConfig(patch.spEconomy)
              : sanitizeSpEconomyConfig(state.adminConfig.spEconomy);
          const nextFluxTransfer =
            patch.fluxTransfer !== undefined
              ? sanitizeFluxTransferConfig(patch.fluxTransfer)
              : sanitizeFluxTransferConfig(state.adminConfig.fluxTransfer);
          const nextSupplyEconomy =
            patch.supplyEconomy !== undefined
              ? sanitizeSupplyEconomyConfig(patch.supplyEconomy)
              : sanitizeSupplyEconomyConfig(state.adminConfig.supplyEconomy);
          const nextSupplyStack =
            patch.supplyStack !== undefined
              ? sanitizeSupplyStackConfig(patch.supplyStack)
              : sanitizeSupplyStackConfig(state.adminConfig.supplyStack);
          const nextEnemyLevel =
            patch.enemyLevel !== undefined
              ? sanitizeEnemyLevelConfig(patch.enemyLevel)
              : sanitizeEnemyLevelConfig(state.adminConfig.enemyLevel);
          const nextTurnPhase =
            patch.turnPhase !== undefined
              ? sanitizeTurnPhaseConfig(patch.turnPhase)
              : sanitizeTurnPhaseConfig(state.adminConfig.turnPhase);
          const nextPrestage =
            patch.prestage !== undefined
              ? sanitizePrestageConfig(patch.prestage)
              : sanitizePrestageConfig(state.adminConfig.prestage);
          const nextStealth =
            patch.stealth !== undefined
              ? sanitizeStealthConfig(patch.stealth)
              : sanitizeStealthConfig(state.adminConfig.stealth);
          const nextMaxLevel =
            patch.maxLevel !== undefined
              ? sanitizeMaxLevel(patch.maxLevel)
              : sanitizeMaxLevel(state.adminConfig.maxLevel);
          setRuntimeMaxLevel(nextMaxLevel);
          const nextBaseSiege =
            patch.baseSiege !== undefined
              ? sanitizeBaseSiegeConfig(patch.baseSiege)
              : sanitizeBaseSiegeConfig(state.adminConfig.baseSiege);
          const nextForceCommit =
            patch.forceCommit !== undefined
              ? sanitizeForceCommitConfig(patch.forceCommit)
              : sanitizeForceCommitConfig(state.adminConfig.forceCommit);
          const nextBuffCards =
            patch.buffCards !== undefined
              ? sanitizeBuffCardsConfig(patch.buffCards)
              : sanitizeBuffCardsConfig(state.adminConfig.buffCards);
          const nextMaxUnitsPerSide = sanitizeMaxUnitsPerSide(
            patch.maxUnitsPerSide !== undefined
              ? patch.maxUnitsPerSide
              : state.adminConfig.maxUnitsPerSide
          );
          const nextBattleSizeOverride = sanitizeBattleSizeOverride(
            patch.battleSizeOverride !== undefined
              ? patch.battleSizeOverride
              : state.adminConfig.battleSizeOverride,
            nextMaxUnitsPerSide
          );
          const nextSectorSizeRanges = sanitizeSectorSizeRanges(
            patch.sectorSizeRanges !== undefined
              ? patch.sectorSizeRanges
              : state.adminConfig.sectorSizeRanges,
            nextMaxUnitsPerSide
          );
          const nextRewardSoftCapUnits = sanitizeRewardSoftCapUnits(
            patch.rewardSoftCapUnits !== undefined
              ? patch.rewardSoftCapUnits
              : state.adminConfig.rewardSoftCapUnits
          );
          const nextAdminConfig: AdminConfig = {
            ...state.adminConfig,
            ...patch,
            maxUnitsPerSide: nextMaxUnitsPerSide,
            battleSizeOverride: nextBattleSizeOverride,
            sectorSizeRanges: nextSectorSizeRanges,
            rewardSoftCapUnits: nextRewardSoftCapUnits,
            events:
              patch.events !== undefined
                ? sanitizeGameEvents(patch.events)
                : sanitizeGameEvents(state.adminConfig.events),
            eventCaps:
              patch.eventCaps !== undefined
                ? sanitizeEventCaps(patch.eventCaps)
                : sanitizeEventCaps(state.adminConfig.eventCaps),
            eventTimezone:
              patch.eventTimezone !== undefined
                ? sanitizeEventTimezone(patch.eventTimezone)
                : sanitizeEventTimezone(state.adminConfig.eventTimezone),
            baseSiege: nextBaseSiege,
            baseTypes: sanitizeBaseTypesConfig(
              patch.baseTypes !== undefined
                ? patch.baseTypes
                : state.adminConfig.baseTypes
            ),
            baseBuffs: sanitizeBaseBuffsConfig(
              patch.baseBuffs !== undefined
                ? patch.baseBuffs
                : state.adminConfig.baseBuffs
            ),
            nationBuffs: sanitizeNationBuffsConfig(
              patch.nationBuffs !== undefined
                ? patch.nationBuffs
                : state.adminConfig.nationBuffs
            ),
            capitalDefense: sanitizeCapitalDefenseConfig(
              patch.capitalDefense !== undefined
                ? patch.capitalDefense
                : state.adminConfig.capitalDefense
            ),
            capitalGuardian: sanitizeCapitalGuardianConfig(
              patch.capitalGuardian !== undefined
                ? patch.capitalGuardian
                : state.adminConfig.capitalGuardian
            ),
            fleets: sanitizeFleetsConfig(
              patch.fleets !== undefined
                ? patch.fleets
                : state.adminConfig.fleets
            ),
            travel: sanitizeTravelConfig(
              patch.travel !== undefined
                ? patch.travel
                : state.adminConfig.travel
            ),
            admirals: sanitizeAdmiralsConfig(
              patch.admirals !== undefined
                ? patch.admirals
                : state.adminConfig.admirals
            ),
            buffCards: nextBuffCards,
            npcBuffCards: sanitizeNpcBuffCardsConfig(
              patch.npcBuffCards !== undefined
                ? patch.npcBuffCards
                : state.adminConfig.npcBuffCards
            ),
            voice: sanitizeVoiceConfig(
              patch.voice !== undefined
                ? patch.voice
                : state.adminConfig.voice
            ),
            mysteryBoxes: sanitizeMysteryBoxesConfig(
              patch.mysteryBoxes !== undefined
                ? patch.mysteryBoxes
                : state.adminConfig.mysteryBoxes
            ),
            reinforcements: sanitizeReinforcementsConfig(
              patch.reinforcements !== undefined
                ? patch.reinforcements
                : state.adminConfig.reinforcements
            ),
            stun: sanitizeStunConfig(
              patch.stun !== undefined ? patch.stun : state.adminConfig.stun
            ),
            worldTime: sanitizeWorldTimeConfig(
              patch.worldTime !== undefined
                ? patch.worldTime
                : state.adminConfig.worldTime
            ),
            threat: sanitizeThreatConfig(
              patch.threat !== undefined
                ? patch.threat
                : state.adminConfig.threat
            ),
            baseLife: sanitizeBaseLifeConfig(
              patch.baseLife !== undefined
                ? patch.baseLife
                : state.adminConfig.baseLife
            ),
            nation: sanitizeNationConfig(
              patch.nation !== undefined
                ? patch.nation
                : state.adminConfig.nation
            ),
            storyteller: sanitizeStorytellerConfig(
              patch.storyteller !== undefined
                ? patch.storyteller
                : state.adminConfig.storyteller
            ),
            supplyConvoys: sanitizeSupplyConvoysConfig(
              patch.supplyConvoys !== undefined
                ? patch.supplyConvoys
                : state.adminConfig.supplyConvoys
            ),
            fleetEvents: sanitizeFleetEventsConfig(
              patch.fleetEvents !== undefined
                ? patch.fleetEvents
                : state.adminConfig.fleetEvents
            ),
            gearMarket: sanitizeGearMarketConfig(
              patch.gearMarket !== undefined
                ? patch.gearMarket
                : state.adminConfig.gearMarket
            ),
            switchesOnV1:
              typeof patch.switchesOnV1 === 'boolean'
                ? patch.switchesOnV1
                : typeof state.adminConfig.switchesOnV1 === 'boolean'
                  ? state.adminConfig.switchesOnV1
                  : true,
            skillMaxV30:
              typeof patch.skillMaxV30 === 'boolean'
                ? patch.skillMaxV30
                : typeof state.adminConfig.skillMaxV30 === 'boolean'
                  ? state.adminConfig.skillMaxV30
                  : true,
            eventsMonthV1:
              typeof patch.eventsMonthV1 === 'boolean'
                ? patch.eventsMonthV1
                : typeof state.adminConfig.eventsMonthV1 === 'boolean'
                  ? state.adminConfig.eventsMonthV1
                  : true,
            merchantEventsV1:
              typeof patch.merchantEventsV1 === 'boolean'
                ? patch.merchantEventsV1
                : typeof state.adminConfig.merchantEventsV1 === 'boolean'
                  ? state.adminConfig.merchantEventsV1
                  : true,
            galacticFederationEventV1:
              typeof patch.galacticFederationEventV1 === 'boolean'
                ? patch.galacticFederationEventV1
                : typeof state.adminConfig.galacticFederationEventV1 === 'boolean'
                  ? state.adminConfig.galacticFederationEventV1
                  : true,
            wpWeekMonthsV1:
              typeof patch.wpWeekMonthsV1 === 'boolean'
                ? patch.wpWeekMonthsV1
                : typeof state.adminConfig.wpWeekMonthsV1 === 'boolean'
                  ? state.adminConfig.wpWeekMonthsV1
                  : true,
            ...sanitizeSupplyShopExtraConfig({
              supplyShopMaxRefreshes:
                patch.supplyShopMaxRefreshes ??
                state.adminConfig.supplyShopMaxRefreshes,
              supplyShopRefreshBaseCost:
                patch.supplyShopRefreshBaseCost ??
                state.adminConfig.supplyShopRefreshBaseCost,
              supplyWpPriceDivisor:
                patch.supplyWpPriceDivisor ??
                state.adminConfig.supplyWpPriceDivisor,
              supplyWpMinTier:
                patch.supplyWpMinTier ?? state.adminConfig.supplyWpMinTier,
              supplyWpDupWeight:
                patch.supplyWpDupWeight ?? state.adminConfig.supplyWpDupWeight,
              supplyWpMaxCopies:
                patch.supplyWpMaxCopies ?? state.adminConfig.supplyWpMaxCopies,
            }),
            wpRefresh: sanitizeWpShopRefreshConfig(
              patch.wpRefresh !== undefined
                ? patch.wpRefresh
                : state.adminConfig.wpRefresh
            ),
            maxLevel: nextMaxLevel,
            skillMaxLevel: sanitizeSkillMaxLevel(
              patch.skillMaxLevel !== undefined
                ? patch.skillMaxLevel
                : state.adminConfig.skillMaxLevel
            ),
            passiveScaleAfter5: sanitizePassiveScaleAfter5(
              patch.passiveScaleAfter5 !== undefined
                ? patch.passiveScaleAfter5
                : state.adminConfig.passiveScaleAfter5
            ),
            restorePctCap: sanitizeRestorePctCap(
              patch.restorePctCap !== undefined
                ? patch.restorePctCap
                : state.adminConfig.restorePctCap
            ),
            passiveSlots: sanitizePassiveSlotsConfig(
              patch.passiveSlots !== undefined
                ? patch.passiveSlots
                : state.adminConfig.passiveSlots
            ),
            activeSlots: sanitizeActiveSlotsConfig(
              patch.activeSlots !== undefined
                ? patch.activeSlots
                : state.adminConfig.activeSlots
            ),
            skillTiers: sanitizeSkillTiersConfig(
              patch.skillTiers !== undefined
                ? patch.skillTiers
                : state.adminConfig.skillTiers
            ),
            skillWpCostFactor: sanitizeSkillWpCostFactor(
              patch.skillWpCostFactor !== undefined
                ? patch.skillWpCostFactor
                : state.adminConfig.skillWpCostFactor
            ),
            skillCardPriceMult: sanitizeSkillCardPriceMult(
              patch.skillCardPriceMult !== undefined
                ? patch.skillCardPriceMult
                : state.adminConfig.skillCardPriceMult
            ),
            priceOverrides: sanitizePriceOverrides(
              patch.priceOverrides !== undefined
                ? patch.priceOverrides
                : state.adminConfig.priceOverrides
            ),
            skillMods: sanitizeSkillMods(
              patch.skillMods !== undefined
                ? patch.skillMods
                : state.adminConfig.skillMods,
              Array.isArray(patch.iconCatalogMods)
                ? patch.iconCatalogMods
                : state.adminConfig.iconCatalogMods
            ),
            cardShop: sanitizeCardShopConfig(
              patch.cardShop !== undefined
                ? patch.cardShop
                : state.adminConfig.cardShop
            ),
            formation: nextFormation,
            forceCommit: nextForceCommit,
            autoEquip: nextAutoEquip,
            starterSet: nextStarterSet,
            statusDisplayDefaults: nextStatusDefaults,
            cardPopupStaggerMs: sanitizeCardPopupStaggerMs(
              patch.cardPopupStaggerMs !== undefined
                ? patch.cardPopupStaggerMs
                : state.adminConfig.cardPopupStaggerMs
            ),
            cardPopupFlightMs: sanitizeCardPopupFlightMs(
              patch.cardPopupFlightMs !== undefined
                ? patch.cardPopupFlightMs
                : state.adminConfig.cardPopupFlightMs
            ),
            cardPopupMaxConcurrent: sanitizeCardPopupMaxConcurrent(
              patch.cardPopupMaxConcurrent !== undefined
                ? patch.cardPopupMaxConcurrent
                : state.adminConfig.cardPopupMaxConcurrent
            ),
            cardPopupZoneWidthPct: sanitizeCardPopupZoneWidthPct(
              patch.cardPopupZoneWidthPct !== undefined
                ? patch.cardPopupZoneWidthPct
                : state.adminConfig.cardPopupZoneWidthPct
            ),
            cardPopupZoneHeightPct: sanitizeCardPopupZoneHeightPct(
              patch.cardPopupZoneHeightPct !== undefined
                ? patch.cardPopupZoneHeightPct
                : state.adminConfig.cardPopupZoneHeightPct
            ),
            cardPopupStartScalePct: sanitizeCardPopupStartScalePct(
              patch.cardPopupStartScalePct !== undefined
                ? patch.cardPopupStartScalePct
                : state.adminConfig.cardPopupStartScalePct
            ),
            cardPopupEndScalePct: sanitizeCardPopupEndScalePct(
              patch.cardPopupEndScalePct !== undefined
                ? patch.cardPopupEndScalePct
                : state.adminConfig.cardPopupEndScalePct
            ),
            cardPopupLanesEnabled: sanitizeCardPopupLanesEnabled(
              patch.cardPopupLanesEnabled !== undefined
                ? patch.cardPopupLanesEnabled
                : state.adminConfig.cardPopupLanesEnabled
            ),
            cardPopupFlightDir: sanitizeCardPopupFlightDir(
              patch.cardPopupFlightDir !== undefined
                ? patch.cardPopupFlightDir
                : state.adminConfig.cardPopupFlightDir
            ),
            cardPopupLaneMap: sanitizeCardPopupLaneMap(
              patch.cardPopupLaneMap !== undefined
                ? {
                    ...(state.adminConfig.cardPopupLaneMap ?? {}),
                    ...patch.cardPopupLaneMap,
                  }
                : state.adminConfig.cardPopupLaneMap
            ),
            ...(() => {
              const f = sanitizeCardPopupFontSizes({
                minPx:
                  patch.cardPopupFontMinPx !== undefined
                    ? patch.cardPopupFontMinPx
                    : state.adminConfig.cardPopupFontMinPx,
                normalPx:
                  patch.cardPopupFontNormalPx !== undefined
                    ? patch.cardPopupFontNormalPx
                    : state.adminConfig.cardPopupFontNormalPx,
                maxPx:
                  patch.cardPopupFontMaxPx !== undefined
                    ? patch.cardPopupFontMaxPx
                    : state.adminConfig.cardPopupFontMaxPx,
              });
              return {
                cardPopupFontMinPx: f.fontMinPx,
                cardPopupFontNormalPx: f.fontNormalPx,
                cardPopupFontMaxPx: f.fontMaxPx,
              };
            })(),
            radarPopupStartScalePct: sanitizeRadarPopupStartScalePct(
              patch.radarPopupStartScalePct !== undefined
                ? patch.radarPopupStartScalePct
                : state.adminConfig.radarPopupStartScalePct
            ),
            radarPopupSmallScalePct: sanitizeRadarPopupSmallScalePct(
              patch.radarPopupSmallScalePct !== undefined
                ? patch.radarPopupSmallScalePct
                : state.adminConfig.radarPopupSmallScalePct
            ),
            radarPopupLargeScalePct: sanitizeRadarPopupLargeScalePct(
              patch.radarPopupLargeScalePct !== undefined
                ? patch.radarPopupLargeScalePct
                : state.adminConfig.radarPopupLargeScalePct
            ),
            radarPopupBigMaxUnits: sanitizeRadarPopupBigMaxUnits(
              patch.radarPopupBigMaxUnits !== undefined
                ? patch.radarPopupBigMaxUnits
                : state.adminConfig.radarPopupBigMaxUnits
            ),
            logExpandedRecentRounds: sanitizeLogExpandedRecentRounds(
              patch.logExpandedRecentRounds !== undefined
                ? patch.logExpandedRecentRounds
                : state.adminConfig.logExpandedRecentRounds
            ),
            noticeDurationSec: sanitizeNoticeDurationSec(
              patch.noticeDurationSec !== undefined
                ? patch.noticeDurationSec
                : state.adminConfig.noticeDurationSec
            ),
            ui: sanitizeAdminUiConfig(
              patch.ui !== undefined
                ? { ...(state.adminConfig.ui ?? {}), ...patch.ui }
                : state.adminConfig.ui
            ),
            bannerDefaultsV1:
              typeof patch.bannerDefaultsV1 === 'boolean'
                ? patch.bannerDefaultsV1
                : typeof state.adminConfig.bannerDefaultsV1 === 'boolean'
                  ? state.adminConfig.bannerDefaultsV1
                  : true,
            cardFramesPerRowDesktop: sanitizeCardFramesPerRowDesktop(
              patch.cardFramesPerRowDesktop !== undefined
                ? patch.cardFramesPerRowDesktop
                : state.adminConfig.cardFramesPerRowDesktop
            ),
            cardFramesPerRowPhone: sanitizeCardFramesPerRowPhone(
              patch.cardFramesPerRowPhone !== undefined
                ? patch.cardFramesPerRowPhone
                : state.adminConfig.cardFramesPerRowPhone
            ),
            frameFx: sanitizeFrameFxConfig(
              patch.frameFx !== undefined
                ? {
                    ...(state.adminConfig.frameFx ?? {}),
                    ...patch.frameFx,
                  }
                : state.adminConfig.frameFx
            ),
            battleStatusStrip: sanitizeBattleStatusStripConfig(
              patch.battleStatusStrip !== undefined
                ? {
                    ...(state.adminConfig.battleStatusStrip ?? {}),
                    ...patch.battleStatusStrip,
                  }
                : state.adminConfig.battleStatusStrip
            ),
            pirates: nextPirates,
            spEconomy: nextSpEconomy,
            fluxTransfer: nextFluxTransfer,
            supplyEconomy: nextSupplyEconomy,
            supplyStack: nextSupplyStack,
            supplyScanCount: sanitizeSupplyScanCount(
              patch.supplyScanCount !== undefined
                ? patch.supplyScanCount
                : state.adminConfig.supplyScanCount
            ),
            enemyLevel: nextEnemyLevel,
            moduleDrop:
              patch.moduleDrop !== undefined
                ? sanitizeModuleDropConfig(patch.moduleDrop)
                : sanitizeModuleDropConfig(state.adminConfig.moduleDrop),
            turnPhase: nextTurnPhase,
            prestage: nextPrestage,
            stealth: nextStealth,
            supplyRewards:
              patch.supplyRewards !== undefined
                ? sanitizeSupplyRewardsConfig(patch.supplyRewards, nextSupplyStack.cap)
                : sanitizeSupplyRewardsConfig(state.adminConfig.supplyRewards, nextSupplyStack.cap),
            crateShop:
              patch.crateShop !== undefined
                ? sanitizeCrateShopConfig(patch.crateShop)
                : sanitizeCrateShopConfig(state.adminConfig.crateShop),
            starterEvent: sanitizeStarterEventConfig(
              patch.starterEvent !== undefined
                ? patch.starterEvent
                : state.adminConfig.starterEvent,
              patch.vouchers !== undefined
                ? patch.vouchers
                : state.adminConfig.vouchers
            ),
            starterSupport: sanitizeStarterSupportConfig(
              patch.starterSupport !== undefined
                ? patch.starterSupport
                : state.adminConfig.starterSupport
            ),
            worldLevel: sanitizeWorldLevelConfig(
              patch.worldLevel !== undefined
                ? patch.worldLevel
                : state.adminConfig.worldLevel
            ),
            rookieBoost: sanitizeRookieBoostConfig(
              patch.rookieBoost !== undefined
                ? patch.rookieBoost
                : state.adminConfig.rookieBoost
            ),
          };
          let updatedPilot =
            patch.formation &&
            state.pilot.squadFormation &&
            state.pilot.squadFormation.length > 0
              ? {
                  ...state.pilot,
                  squadFormation: enforceFormationCapacities(
                    state.pilot.squadFormation,
                    nextFormation
                  ),
                }
              : state.pilot;
          if (patch.pirates !== undefined) {
            updatedPilot = {
              ...updatedPilot,
              pirateIncidents: sanitizePirateIncidents(
                updatedPilot.pirateIncidents,
                updatedPilot.campaignMonth,
                nextPirates
              ),
            };
          }
          if (
            patch.starterSet &&
            nextStarterSet.enabled &&
            nextStarterSet.boostScope === 'fill_empty_slots'
          ) {
            updatedPilot = fillEmptyStarterSlotsForPilot(
              updatedPilot,
              nextStarterSet
            ).pilot;
          }
          return {
            adminConfig: nextAdminConfig,
            pilot: updatedPilot,
            ...(patch.skillTiers !== undefined ||
            patch.skillMods !== undefined ||
            patch.cardShop !== undefined
              ? {
                  cardShopStockWp: sanitizeCardShopStock(
                    state.cardShopStockWp,
                    updatedPilot.ownedOpeningCards,
                    nextAdminConfig
                  ),
                  cardChestStockWp: sanitizeCardChestStock(
                    state.cardChestStockWp,
                    updatedPilot.ownedOpeningCards,
                    nextAdminConfig
                  ),
                }
              : {}),
          };
        });
      },

      adminExportSaveJson: () => {
        const state = get();
        const payload = {
          version: CURRENT_SAVE_VERSION,
          exportedAt: new Date().toISOString(),
          state: {
            pilot: state.pilot,
            shopStock: state.shopStock,
            supplyShopStock: state.supplyShopStock,
            supplyShopStockWp: state.supplyShopStockWp,
            voucherShopStockWp: state.voucherShopStockWp,
            valueCardStockCredit: state.valueCardStockCredit,
            valueCardStockWp: state.valueCardStockWp,
            cardShopStockWp: state.cardShopStockWp,
            cardChestStockWp: state.cardChestStockWp,
            crateShopStockWp: state.crateShopStockWp,
            crateShopStockCredit: state.crateShopStockCredit,
            blackMarketOffer: state.blackMarketOffer,
            supplyShopRefresh: state.supplyShopRefresh,
            wpMarketOffers: state.wpMarketOffers,
            battlesUntilRestock: state.battlesUntilRestock,
            inventoryFilterState: state.inventoryFilterState,
            quickSellConfig: state.quickSellConfig,
            selectedSectorId: state.selectedSectorId,
            hasSaveData: state.hasSaveData,
            muted: state.muted,
            battleSpeed: state.battleSpeed,
            skipAnimations: state.skipAnimations,
            battleViewMode: state.battleViewMode,
            language: state.language,
            adminConfig: state.adminConfig,
          },
        };
        return JSON.stringify(payload, null, 2);
      },

      adminImportSaveJson: (rawJson) => {
        try {
          const parsed = JSON.parse(rawJson);
          if (!parsed || typeof parsed !== 'object') {
            return { ok: false, error: 'Invalid JSON object' };
          }
          const version =
            typeof (parsed as { version?: unknown }).version === 'number'
              ? (parsed as { version: number }).version
              : CURRENT_SAVE_VERSION;
          const payloadState =
            (parsed as { state?: unknown }).state ?? parsed;
          const migrated = migrateSaveData(payloadState, version);
          const effectiveAdminConfig = pickImportedConfig(migrated.adminConfig);
          setRuntimeMaxLevel(effectiveAdminConfig.maxLevel);
          setActiveMapPack(effectiveAdminConfig.mapPack ?? null);
          set({
            ...migrated,
            adminConfig: effectiveAdminConfig,
            battle: null,
            screen: migrated.hasSaveData ? 'HANGAR' : 'TITLE',
          });
          return { ok: true };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      },

      exportSaveStateSnapshot: () => {
        return buildSaveSnapshotFromState(get());
      },

      importSaveFromEnvelope: (rawState, saveVersion) => {
        const state = get();
        if (isBattleActive(state)) {
          return {
            ok: false,
            code: 'BATTLE_ACTIVE',
            error: 'Cannot import save while a battle is active.',
          };
        }

        const verCheck = validateImportSaveVersion(
          saveVersion,
          CURRENT_SAVE_VERSION
        );
        if (!verCheck.ok) {
          return {
            ok: false,
            code: 'VERSION_TOO_NEW',
            error: verCheck.error.message,
          };
        }

        if (!isValidSavePayloadShape(rawState, saveVersion)) {
          return {
            ok: false,
            code: 'CORRUPT',
            error: 'Imported save payload is missing pilot data.',
          };
        }

        const migrated = migrateSaveData(rawState, saveVersion);
        const effectiveAdminConfig = pickImportedConfig(migrated.adminConfig);
        setRuntimeMaxLevel(effectiveAdminConfig.maxLevel);
        setActiveMapPack(effectiveAdminConfig.mapPack ?? null);
        const rawObj = rawState as Record<string, unknown>;
        const importedAutoRepeatStopOnDefeat =
          typeof rawObj.autoRepeatStopOnDefeat === 'boolean'
            ? rawObj.autoRepeatStopOnDefeat
            : state.autoRepeatStopOnDefeat;

        // Store a one-time backup of the current save under a separate localStorage key before overwriting
        const currentBackup = {
          version: CURRENT_SAVE_VERSION,
          backedUpAt: new Date().toISOString(),
          state: buildSaveSnapshotFromState(state),
        };
        writeImportBackupRaw(JSON.stringify(currentBackup));

        soundFx.setMuted(migrated.muted);
        set({
          ...migrated,
          adminConfig: effectiveAdminConfig,
          autoRepeatStopOnDefeat: importedAutoRepeatStopOnDefeat,
          battle: null,
          screen: migrated.hasSaveData ? 'HANGAR' : 'TITLE',
          activeTab: 'gear',
          shopSubTab: 'buy',
          autoBattleEnabled: false,
          autoRepeatSession: null,
          autoRepeatToast: null,
          battleLaunchToast: null,
          quickSellUndo: null,
          autoEquipUndo: null,
          tacticsModalOpen: false,
          adminPanelOpen: false,
          hasImportBackup: true,
        });

        return { ok: true, migratedVersion: saveVersion };
      },

      undoSaveImport: () => {
        const state = get();
        if (isBattleActive(state)) {
          return {
            ok: false,
            error: 'Cannot undo import while a battle is active.',
          };
        }

        const rawBackup = readImportBackupRaw();
        if (!rawBackup) {
          set({ hasImportBackup: false });
          return { ok: false, error: 'No import backup available.' };
        }

        try {
          const parsed = JSON.parse(rawBackup) as {
            version?: number;
            state?: unknown;
          };
          const backupVersion =
            typeof parsed.version === 'number'
              ? parsed.version
              : CURRENT_SAVE_VERSION;
          const backupPayload = parsed.state ?? parsed;
          if (!isValidSavePayloadShape(backupPayload, backupVersion)) {
            clearImportBackupRaw();
            set({ hasImportBackup: false });
            return { ok: false, error: 'Backup data is invalid.' };
          }

          const restored = migrateSaveData(backupPayload, backupVersion);
          const effectiveAdminConfig = pickImportedConfig(restored.adminConfig);
          setRuntimeMaxLevel(effectiveAdminConfig.maxLevel);
          setActiveMapPack(effectiveAdminConfig.mapPack ?? null);
          const rawObj = backupPayload as Record<string, unknown>;
          const restoredAutoRepeatStopOnDefeat =
            typeof rawObj.autoRepeatStopOnDefeat === 'boolean'
              ? rawObj.autoRepeatStopOnDefeat
              : state.autoRepeatStopOnDefeat;

          clearImportBackupRaw();
          soundFx.setMuted(restored.muted);
          set({
            ...restored,
            adminConfig: effectiveAdminConfig,
            autoRepeatStopOnDefeat: restoredAutoRepeatStopOnDefeat,
            battle: null,
            screen: restored.hasSaveData ? 'HANGAR' : 'TITLE',
            activeTab: 'gear',
            shopSubTab: 'buy',
            autoBattleEnabled: false,
            autoRepeatSession: null,
            autoRepeatToast: null,
            battleLaunchToast: null,
            quickSellUndo: null,
            autoEquipUndo: null,
            tacticsModalOpen: false,
            adminPanelOpen: false,
            hasImportBackup: false,
          });
          return { ok: true };
        } catch (err) {
          clearImportBackupRaw();
          set({ hasImportBackup: false });
          return {
            ok: false,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      },
    }),
    {
      name: 'starfront_mech_rpg_save_v1',
      version: CURRENT_SAVE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        pilot: state.pilot,
        shopStock: state.shopStock,
        supplyShopStock: state.supplyShopStock,
        supplyShopStockWp: state.supplyShopStockWp,
        voucherShopStockWp: state.voucherShopStockWp,
        valueCardStockCredit: state.valueCardStockCredit,
        valueCardStockWp: state.valueCardStockWp,
        cardShopStockWp: state.cardShopStockWp,
        cardChestStockWp: state.cardChestStockWp,
        crateShopStockWp: state.crateShopStockWp,
        crateShopStockCredit: state.crateShopStockCredit,
        blackMarketOffer: state.blackMarketOffer,
        supplyShopRefresh: state.supplyShopRefresh,
        wpMarketOffers: state.wpMarketOffers,
        battlesUntilRestock: state.battlesUntilRestock,
        inventoryFilterState: state.inventoryFilterState,
        quickSellConfig: state.quickSellConfig,
        selectedSectorId: state.selectedSectorId,
        hasSaveData: state.hasSaveData,
        muted: state.muted,
        battleSpeed: state.battleSpeed,
        skipAnimations: state.skipAnimations,
        battleViewMode: state.battleViewMode,
        language: state.language,
        autoRepeatStopOnDefeat: state.autoRepeatStopOnDefeat,
        adminConfig: state.adminConfig,
      }),
      migrate: (persistedState: unknown, version: number) =>
        migrateSaveData(persistedState, version),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.error('[useGameStore] Failed to rehydrate persisted state:', error);
          return;
        }
        if (state) {
          if (state.pilot) state.pilot = releaseFleetsWithoutBattle(state.pilot);
          // Validate & sanitize persisted UI slice + per-device speed & loop prefs
          const deviceSpeed = readDeviceBattleSpeed();
          if (deviceSpeed !== null) {
            state.battleSpeed = deviceSpeed;
          } else if (!ALLOWED_BATTLE_SPEEDS.includes(state.battleSpeed)) {
            state.battleSpeed = 1;
          }
          if (
            state.battleViewMode !== null &&
            state.battleViewMode !== 'card' &&
            state.battleViewMode !== 'radar'
          ) {
            state.battleViewMode = null;
          }
          if (state.language !== 'en' && state.language !== 'vi') {
            state.language = 'vi';
          }
          if (!state.adminConfig || typeof state.adminConfig !== 'object') {
            setActiveMapPack(null);
            state.adminConfig = createDefaultAdminConfig();
          } else {
            const rawAdmin = state.adminConfig as unknown as Record<
              string,
              unknown
            >;
            const sanitizedMapPack = sanitizeMapPack(rawAdmin.mapPack);
            setActiveMapPack(sanitizedMapPack);
            const sanitizedFormation = sanitizeFormationConfig(rawAdmin);
            const hadSwitchesOnV1 = sanitizeSwitchesOnV1(rawAdmin.switchesOnV1);
            const hadSkillMaxV30 = sanitizeSkillMaxV30(rawAdmin.skillMaxV30);
            const hadEventsMonthV1 = sanitizeEventsMonthV1(rawAdmin.eventsMonthV1);
            const hadMerchantEventsV1 = sanitizeMerchantEventsV1(
              rawAdmin.merchantEventsV1
            );
            const hadGalacticFederationEventV1 =
              sanitizeGalacticFederationEventV1(
                rawAdmin.galacticFederationEventV1
              );
            const hadWpWeekMonthsV1 = sanitizeWpWeekMonthsV1(
              rawAdmin.wpWeekMonthsV1
            );
            state.adminConfig = {
              ...createDefaultAdminConfig(),
              ...state.adminConfig,
              mapPack: sanitizedMapPack,
              maxLevel: sanitizeMaxLevel(rawAdmin.maxLevel),
              formation: sanitizedFormation,
              autoEquip: sanitizeAutoEquipConfig(rawAdmin.autoEquip),
              starterSet: sanitizeStarterSetConfig(rawAdmin.starterSet),
              statusDisplayDefaults: sanitizeStatusDisplayDefaults(
                rawAdmin.statusDisplayDefaults
              ),
              cardPopupStaggerMs: sanitizeCardPopupStaggerMs(
                rawAdmin.cardPopupStaggerMs
              ),
              cardPopupFlightMs: sanitizeCardPopupFlightMs(
                rawAdmin.cardPopupFlightMs
              ),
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
              cardPopupLaneMap: sanitizeCardPopupLaneMap(
                rawAdmin.cardPopupLaneMap
              ),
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
              logExpandedRecentRounds: sanitizeLogExpandedRecentRounds(
                rawAdmin.logExpandedRecentRounds
              ),
              noticeDurationSec: sanitizeNoticeDurationSec(
                rawAdmin.noticeDurationSec
              ),
              ui: sanitizeAdminUiConfig(rawAdmin.ui),
              bannerDefaultsV1: sanitizeBannerDefaultsV1(
                rawAdmin.bannerDefaultsV1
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
              ...sanitizeSupplyShopConfig(rawAdmin as Partial<AdminConfig>),
              ...sanitizeSupplyShopExtraConfig(rawAdmin as Partial<AdminConfig>),
              spEconomy: sanitizeSpEconomyConfig(rawAdmin.spEconomy),
              fluxTransfer: sanitizeFluxTransferConfig(rawAdmin.fluxTransfer),
              supplyEconomy: sanitizeSupplyEconomyConfig(rawAdmin.supplyEconomy),
              supplyStack: sanitizeSupplyStackConfig(rawAdmin.supplyStack),
              supplyScanCount: sanitizeSupplyScanCount(rawAdmin.supplyScanCount),
              enemyLevel: sanitizeEnemyLevelConfig(rawAdmin.enemyLevel),
              moduleDrop: sanitizeModuleDropConfig(rawAdmin.moduleDrop),
              pirates: sanitizePiratesConfig(rawAdmin.pirates),
              stealth: sanitizeStealthConfig(rawAdmin.stealth),
              skillMaxLevel: sanitizeSkillMaxLevel(rawAdmin.skillMaxLevel),
              passiveScaleAfter5: sanitizePassiveScaleAfter5(
                rawAdmin.passiveScaleAfter5
              ),
              restorePctCap: sanitizeRestorePctCap(rawAdmin.restorePctCap),
              passiveSlots: sanitizePassiveSlotsConfig(rawAdmin.passiveSlots),
              activeSlots: sanitizeActiveSlotsConfig(rawAdmin.activeSlots),
              skillTiers: sanitizeSkillTiersConfig(rawAdmin.skillTiers),
              skillWpCostFactor: sanitizeSkillWpCostFactor(
                rawAdmin.skillWpCostFactor
              ),
              skillCardPriceMult: sanitizeSkillCardPriceMult(
                rawAdmin.skillCardPriceMult
              ),
              priceOverrides: sanitizePriceOverrides(rawAdmin.priceOverrides),
              starterEvent: sanitizeStarterEventConfig(
                rawAdmin.starterEvent,
                rawAdmin.vouchers as AdminConfig['vouchers']
              ),
              starterSupport: sanitizeStarterSupportConfig(
                rawAdmin.starterSupport
              ),
              worldLevel: sanitizeWorldLevelConfig(rawAdmin.worldLevel),
              rookieBoost: sanitizeRookieBoostConfig(
                rawAdmin.rookieBoost as AdminConfig['rookieBoost']
              ),
              buffCards: sanitizeBuffCardsConfig(rawAdmin.buffCards),
              npcBuffCards: sanitizeNpcBuffCardsConfig(
                rawAdmin.npcBuffCards as AdminConfig['npcBuffCards']
              ),
              cardShop: sanitizeCardShopConfig(rawAdmin.cardShop),
              voice: sanitizeVoiceConfig(
                rawAdmin.voice as AdminConfig['voice']
              ),
              reinforcements: sanitizeReinforcementsConfig(
                rawAdmin.reinforcements as AdminConfig['reinforcements']
              ),
              stun: sanitizeStunConfig(
                rawAdmin.stun as AdminConfig['stun']
              ),
              worldTime: sanitizeWorldTimeConfig(rawAdmin.worldTime),
              events: sanitizeGameEvents(rawAdmin.events),
              eventCaps: sanitizeEventCaps(rawAdmin.eventCaps),
              eventTimezone: sanitizeEventTimezone(rawAdmin.eventTimezone),
              crateShop: sanitizeCrateShopConfig(rawAdmin.crateShop),
              valueCardShop: sanitizeValueCardShopConfig(rawAdmin.valueCardShop),
              threat: sanitizeThreatConfig(rawAdmin.threat),
              baseLife: sanitizeBaseLifeConfig(rawAdmin.baseLife),
              baseTypes: sanitizeBaseTypesConfig(rawAdmin.baseTypes),
              baseBuffs: sanitizeBaseBuffsConfig(rawAdmin.baseBuffs),
              nationBuffs: sanitizeNationBuffsConfig(
                rawAdmin.nationBuffs as
                  | Partial<import('../types/game').NationBuffsConfig>
                  | undefined
              ),
              capitalDefense: sanitizeCapitalDefenseConfig(
                rawAdmin.capitalDefense as
                  | Partial<import('../types/game').CapitalDefenseConfig>
                  | undefined
              ),
              capitalGuardian: sanitizeCapitalGuardianConfig(
                rawAdmin.capitalGuardian as
                  | Partial<import('../types/game').CapitalGuardianConfig>
                  | undefined
              ),
              fleets: sanitizeFleetsConfig(
                rawAdmin.fleets as
                  | Partial<import('../types/game').FleetsConfig>
                  | undefined
              ),
              travel: sanitizeTravelConfig(
                rawAdmin.travel as
                  | Partial<import('../types/game').TravelConfig>
                  | undefined
              ),
              admirals: sanitizeAdmiralsConfig(
                rawAdmin.admirals as
                  | Partial<import('../types/game').AdmiralsConfig>
                  | undefined
              ),
              nation: sanitizeNationConfig(rawAdmin.nation),
              switchesOnV1: hadSwitchesOnV1,
              skillMaxV30: hadSkillMaxV30,
              eventsMonthV1: hadEventsMonthV1,
              merchantEventsV1: hadMerchantEventsV1,
              galacticFederationEventV1: hadGalacticFederationEventV1,
              wpWeekMonthsV1: hadWpWeekMonthsV1,
              rewardMultiplier:
                typeof state.adminConfig.rewardMultiplier === 'number' &&
                Number.isFinite(state.adminConfig.rewardMultiplier) &&
                state.adminConfig.rewardMultiplier > 0
                  ? state.adminConfig.rewardMultiplier
                  : BALANCE_CONFIG.rewardMultDefault,
            };
            // Remove legacy dead fields if present on old saves
            const cleaned = state.adminConfig as unknown as Record<
              string,
              unknown
            >;
            delete cleaned.formationFrontCapacity;
            delete cleaned.formationBackCapacity;
            delete cleaned.backRowDamageReduction;
            state.adminConfig = applyDefaultSwitchesOn(state.adminConfig);
            state.adminConfig = applyDefaultSkillMaxV30(state.adminConfig);
            state.adminConfig = applyIntelBagMigration(state.adminConfig);
            state.adminConfig = applyIntelDefaultsV2Migration(state.adminConfig);
            state.adminConfig = applyEventsMonthV1Migration(state.adminConfig);
            state.adminConfig = applyMerchantEventsV1Migration(state.adminConfig);
            state.adminConfig = applyGalacticFederationEventV1Migration(
              state.adminConfig,
              state.pilot?.worldClock?.worldDay ?? 0
            );
            state.adminConfig = applyWpWeekMonthsV1Migration(state.adminConfig);
            state.adminConfig = applyBannerDefaultsV1Migration(state.adminConfig);
            state.adminConfig = applyThreatReinforceOffMigration(state.adminConfig);
            state.adminConfig = applyEnemyLevelRangesV2Migration(state.adminConfig);
            state.adminConfig = applyVoiceV2Migration(state.adminConfig);
            state.adminConfig = applySupplyPassiveV2Migration(state.adminConfig);
            if (!hadSwitchesOnV1 && state.pilot && typeof state.pilot === 'object') {
              state.pilot = applyDefaultAutoSuppliesOnToPilot(state.pilot);
            }
          }
          const onlineOverride = getEffectiveOnlineConfigOverride();
          if (onlineOverride) {
            state.adminConfig = onlineOverride;
            setActiveMapPack(onlineOverride.mapPack ?? null);
          }
          setRuntimeMaxLevel(state.adminConfig.maxLevel);
          if (
            typeof state.selectedSectorId !== 'string' ||
            !getMapNodeById(state.selectedSectorId)
          ) {
            state.selectedSectorId = getDefaultSelectedNodeId();
          }
          if (state.pilot && typeof state.pilot === 'object') {
            state.pilot.worldClock = sanitizeWorldClock(state.pilot.worldClock);
            if (state.pilot.cards !== undefined) {
              const sanitizedCards = sanitizeOwnedCards(state.pilot.cards);
              if (Object.keys(sanitizedCards).length > 0) {
                state.pilot.cards = sanitizedCards;
              } else {
                delete state.pilot.cards;
              }
            }
            const sanitizedBuffCards = sanitizePilotBuffCards(
              state.pilot.buffCards
            );
            if (Object.keys(sanitizedBuffCards).length > 0) {
              state.pilot.buffCards = sanitizedBuffCards;
            } else {
              delete state.pilot.buffCards;
            }
            const sanitizedActiveBuffs = sanitizePilotActiveBuffs(
              state.pilot.activeBuffs,
              state.pilot.activeExpBoostBattles
            );
            if (Object.keys(sanitizedActiveBuffs).length > 0) {
              state.pilot.activeBuffs = sanitizedActiveBuffs;
            } else {
              delete state.pilot.activeBuffs;
            }
            delete state.pilot.activeExpBoostBattles;
            if (state.pilot.starterEventGranted !== undefined) {
              const sanitizedGranted = sanitizeStarterEventGranted(
                state.pilot.starterEventGranted
              );
              if (sanitizedGranted.length > 0) {
                state.pilot.starterEventGranted = sanitizedGranted;
              } else {
                delete state.pilot.starterEventGranted;
              }
            }
            if (
              !Array.isArray(state.pilot.squadFormation) ||
              state.pilot.squadFormation.length === 0
            ) {
              const migratedFormation = migrateLegacySquadFormation(
                state.pilot.squadFormation,
                state.pilot.name,
                state.pilot.activeGearId,
                state.adminConfig.formation,
                state.pilot.formationCustomized
              );
              state.pilot.squadFormation = migratedFormation.squadFormation;
              state.pilot.formationCustomized =
                migratedFormation.formationCustomized;
            } else {
              state.pilot.squadFormation = enforceFormationCapacities(
                state.pilot.squadFormation,
                state.adminConfig.formation
              );
            }
            state.pilot.pirateIncidents = sanitizePirateIncidents(
              state.pilot.pirateIncidents,
              state.pilot.campaignMonth ?? 1,
              state.adminConfig.pirates
            );
            state.pilot = ensureIdle(
              state.pilot,
              state.adminConfig.pirates,
              Math.random,
              state.adminConfig
            );
          }
          // Guarantee shop stock and WP market offers are NEVER empty on reload!
          const activeGear = state.pilot?.gears?.[state.pilot?.activeGearId];
          const refLevel = activeGear?.level ?? 1;
          if (
            !Array.isArray(state.shopStock) ||
            state.shopStock.length === 0 ||
            !state.shopStock.some((it) => !it.soldOut)
          ) {
            state.shopStock = generateCategorizedShopStock(
              refLevel,
              buildShopOptionsFromState(state.pilot, state.adminConfig)
            );
          }
          if (!Array.isArray(state.supplyShopStock)) {
            state.supplyShopStock = generateSupplyShopStock(
              getMaxGearLevel(state.pilot),
              state.adminConfig,
              SUPPLY_TEMPLATES
            );
          } else {
            state.supplyShopStock = sanitizeSupplyShopStock(
              state.supplyShopStock,
              state.adminConfig
            );
          }
          const sanitizedWpStock = Array.isArray(state.supplyShopStockWp)
            ? sanitizeSupplyShopStockWp(state.supplyShopStockWp, state.adminConfig)
            : [];
          if (sanitizedWpStock.length > 0) {
            state.supplyShopStockWp = sanitizedWpStock;
          } else {
            state.supplyShopStockWp = generateSupplyShopStockWp(
              getMaxGearLevel(state.pilot),
              state.adminConfig,
              state.supplyShopStock.length,
              SUPPLY_TEMPLATES
            );
          }
          const sanitizedVoucherStock = Array.isArray(state.voucherShopStockWp)
            ? sanitizeVoucherShopStockWp(state.voucherShopStockWp, state.adminConfig.vouchers)
            : [];
          if (sanitizedVoucherStock.length > 0) {
            state.voucherShopStockWp = sanitizedVoucherStock;
          } else {
            state.voucherShopStockWp = rollVoucherShopStockWp(state.adminConfig.vouchers);
          }
          if (Array.isArray(state.valueCardStockCredit)) {
            state.valueCardStockCredit = sanitizeValueCardStock(
              state.valueCardStockCredit,
              state.adminConfig,
              'credit'
            );
          } else {
            state.valueCardStockCredit = rollValueCardStock(
              'credit',
              state.adminConfig,
              state.adminConfig
            );
          }
          if (Array.isArray(state.valueCardStockWp)) {
            state.valueCardStockWp = sanitizeValueCardStock(
              state.valueCardStockWp,
              state.adminConfig,
              'wp'
            );
          } else {
            state.valueCardStockWp = rollValueCardStock(
              'wp',
              state.adminConfig,
              state.adminConfig
            );
          }
          if (!Array.isArray(state.cardShopStockWp)) {
            state.cardShopStockWp = rollCardShopStock(
              state.pilot?.ownedOpeningCards ?? [],
              state.adminConfig
            );
          } else {
            state.cardShopStockWp = sanitizeCardShopStock(
              state.cardShopStockWp,
              state.pilot?.ownedOpeningCards ?? [],
              state.adminConfig
            );
          }
          if (!Array.isArray(state.cardChestStockWp)) {
            state.cardChestStockWp = rollCardChestStock(
              state.pilot?.ownedOpeningCards ?? [],
              state.adminConfig
            );
          } else {
            state.cardChestStockWp = sanitizeCardChestStock(
              state.cardChestStockWp,
              state.pilot?.ownedOpeningCards ?? [],
              state.adminConfig
            );
          }
          state.crateShopStockWp = Array.isArray(state.crateShopStockWp)
            ? sanitizeCrateShopStock(state.crateShopStockWp, state.adminConfig)
            : [];
          state.crateShopStockCredit = Array.isArray(state.crateShopStockCredit)
            ? sanitizeCrateShopStock(state.crateShopStockCredit, state.adminConfig)
            : [];
          state.blackMarketOffer = sanitizeBlackMarketMedalOffer(
            state.blackMarketOffer
          );
          state.supplyShopRefresh = sanitizeSupplyShopRefresh(
            state.supplyShopRefresh
          );
          if (
            !Array.isArray(state.wpMarketOffers) ||
            state.wpMarketOffers.length === 0
          ) {
            state.wpMarketOffers = generateWpMarketOffers({
              shipyardBonus: hasOperationalShipyard(state.pilot),
              adminConfig: state.adminConfig,
            });
          }
          if (
            typeof state.battlesUntilRestock !== 'number' ||
            state.battlesUntilRestock < 1
          ) {
            state.battlesUntilRestock = SHOP_STOCK_CONFIG.restockEveryNBattles;
          }
          if (!state.inventoryFilterState || typeof state.inventoryFilterState !== 'object') {
            state.inventoryFilterState = getDefaultInventoryFilterState();
          }
          if (!state.quickSellConfig || typeof state.quickSellConfig !== 'object') {
            state.quickSellConfig = { ...DEFAULT_QUICK_SELL_CONFIG };
          }
          // Ensure transient modal/UI flags are always reset on reload
          state.adminPanelOpen = false;
          state.tacticsModalOpen = false;
          state.quickSellUndo = null;
          state.autoEquipUndo = null;
          state.hasImportBackup = hasPersistedImportBackup();
          state.adminUnlocked = readPersistedAdminUnlock();
          state.muted = typeof state.muted === 'boolean' ? state.muted : true;
          state.skipAnimations = Boolean(state.skipAnimations);
          const hasStoredLoopPrefs =
            typeof window !== 'undefined' &&
            Boolean(window.localStorage?.getItem(LOOP_PREFS_STORAGE_KEY));
          const resolvedLoopPrefs = hasStoredLoopPrefs
            ? readDeviceLoopPrefs()
            : typeof state.autoRepeatStopOnDefeat === 'boolean'
            ? (() => {
                const migrated = migrateLegacyLoopPrefs(
                  state.autoRepeatStopOnDefeat
                );
                writeDeviceLoopPrefs(migrated);
                return migrated;
              })()
            : readDeviceLoopPrefs();
          state.autoRepeatDefeatRule = resolvedLoopPrefs.defeatRule;
          state.autoRepeatDefeatStreakLimit = clampDefeatStreakLimit(
            resolvedLoopPrefs.defeatStreakLimit,
            DEFAULT_DEFEAT_STREAK_LIMIT
          );
          state.autoRepeatStopOnDefeat =
            resolvedLoopPrefs.defeatRule === 'stop_immediately';
          state.autoRepeatToast = null;
          state.battleLaunchToast = null;
          state.systemToastQueue = [];
          soundFx.setMuted(state.muted);
        }
      },
    }
  )
);

useGameStore.subscribe((state, prevState) => {
  if (state.adminConfig?.maxLevel !== prevState.adminConfig?.maxLevel) {
    setRuntimeMaxLevel(state.adminConfig?.maxLevel);
  }
});

registerPirateBattleSourceProvider(
  () => useGameStore.getState().adminConfig?.pirates
);

registerMissionBattleSourceProvider(
  () => useGameStore.getState().adminConfig?.baseLife
);
