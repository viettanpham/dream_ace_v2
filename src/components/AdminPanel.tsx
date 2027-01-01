import { useDeferredValue, useEffect, useState, type CSSProperties } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Trash2,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react';
import { isServerMode } from '../lib/serverMode';
import { useAccountStore } from '../store/useAccountStore';
import { ADMIN_TAB_META, getAdminTabColor } from './admin/adminSectionMeta';
import { SupplyEconomyAdminBlock } from './admin/SupplyEconomyAdminBlock';
import { SupplyRewardsAdminBlock } from './admin/SupplyRewardsAdminBlock';
import { CrateShopAdminBlock } from './admin/CrateShopAdminBlock';
import { PriceTableAdminBlock } from './admin/PriceTableAdminBlock';
import { SupplyGiveAdminBlock } from './admin/SupplyGiveAdminBlock';
import { NpcSupplyAdminBlock } from './admin/NpcSupplyAdminBlock';
import { NpcBuffCardsAdminBlock } from './admin/NpcBuffCardsAdminBlock';
import { VoiceAdminBlock } from './admin/VoiceAdminBlock';
import { EnemyLevelAdminBlock } from './admin/EnemyLevelAdminBlock';
import { EnrageAdminBlock } from './admin/EnrageAdminBlock';
import { BattleRewardsAdminBlock } from './admin/BattleRewardsAdminBlock';
import { BattlePenaltyAdminBlock } from './admin/BattlePenaltyAdminBlock';
import { MapPackAdminBlock } from './admin/MapPackAdminBlock';
import { WorldClockAdminBlock } from './admin/WorldClockAdminBlock';
import { WorldGenAdminBlock } from './admin/WorldGenAdminBlock';
import { BaseBuffsAdminBlock } from './admin/BaseBuffsAdminBlock';
import { NationBuffsAdminBlock } from './admin/NationBuffsAdminBlock';
import { BaseSiegeAdminBlock } from './admin/BaseSiegeAdminBlock';
import { BaseTypesAdminBlock } from './admin/BaseTypesAdminBlock';
import { StarterEventAdminBlock } from './admin/StarterEventAdminBlock';
import { StarterSupportAdminBlock } from './admin/StarterSupportAdminBlock';
import { WorldLevelAdminBlock } from './admin/WorldLevelAdminBlock';
import { RookieBoostAdminBlock } from './admin/RookieBoostAdminBlock';
import { EventsAdminBlock } from './admin/EventsAdminBlock';
import { EventSettingsAdminBlock } from './admin/EventSettingsAdminBlock';
import { Event3CatalogAdminBlock } from './admin/Event3CatalogAdminBlock';
import { WorldFxAdminBlock } from './admin/WorldFxAdminBlock';
import { BaseReinforceAdminBlock } from './admin/BaseReinforceAdminBlock';
import { CivilForceAdminBlock } from './admin/CivilForceAdminBlock';
import { SecretariesAdminBlock } from './admin/SecretariesAdminBlock';
import { RaidAdminBlock } from './admin/RaidAdminBlock';
import { EventCapsAdminBlock } from './admin/EventCapsAdminBlock';
import { ThreatAdminBlock } from './admin/ThreatAdminBlock';
import { VoucherAdminBlock } from './admin/VoucherAdminBlock';
import { ValueCardShopAdminBlock } from './admin/ValueCardShopAdminBlock';
import { SkillTiersAdminBlock } from './admin/SkillTiersAdminBlock';
import { SkillEditorAdminBlock } from './admin/SkillEditorAdminBlock';
import { CardShopAdminBlock } from './admin/CardShopAdminBlock';
import { BuffCardsAdminBlock } from './admin/BuffCardsAdminBlock';
import { CardTiersMedalsAdminBlock } from './admin/CardTiersMedalsAdminBlock';
import { BattleSizeAdminBlock } from './admin/BattleSizeAdminBlock';
import { AdminFieldHint } from './admin/AdminFieldHint';
import { FrameFxAdminBlock } from './admin/FrameFxAdminBlock';
import { ReinforcementsAdminBlock } from './admin/ReinforcementsAdminBlock';
import { FleetHireAdminBlock } from './admin/FleetHireAdminBlock';
import { CommanderFleetsAdminBlock } from './admin/CommanderFleetsAdminBlock';
import { StunAdminBlock } from './admin/StunAdminBlock';
import { ContentSourceAdminBlock } from './admin/ContentSourceAdminBlock';
import { AdminServerSaveBar } from './admin/AdminServerSaveBar';
import { ConfigOnlineAdminBlock } from './admin/ConfigOnlineAdminBlock';
import { ConfigTransferAdminBlock } from './admin/ConfigTransferAdminBlock';
import { MysteryBoxAdminBlock } from './admin/MysteryBoxAdminBlock';
import { MusterAdminBlock } from './admin/MusterAdminBlock';
import {
  BaseLifeBuildingsBlock,
  BaseLifeCapitalScaleBlock,
  BaseLifeChiVienBlock,
  BaseLifeClashesBlock,
  BaseLifeEconomyBlock,
  BaseLifeGarrisonBlock,
  BaseLifePopulationBlock,
  BaseLifeSecurityBlock,
  BaseLifeSupplyBlock,
  BaseLifeSwitchesBlock,
  BaseLifeTiersBlock,
  BaseLifeTradeBlock,
  BaseLifeTraitsBlock,
} from './admin/BaseLifeAdminBlocks';
import {
  BaseLifeCampAdminBlock,
  BaseLifeGovAidAdminBlock,
  BaseLifeJobsAdminBlock,
  BaseLifeMigrationAdminBlock,
  BaseLifeMoodAdminBlock,
  BaseLifeNanoAdminBlock,
  BaseLifeProductionAdminBlock,
  BaseLifeRelocationAdminBlock,
} from './admin/ResidentsAdminBlocks';
import {
  BuildingCatalogAdminBlock,
  BuildingRulesAdminBlock,
} from './admin/BuildingCatalogAdminBlock';
import {
  BaseCombatSkillsAdminBlock,
  CruiseMissileAdminBlock,
} from './admin/BaseCombatSkillsAdminBlock';
import {
  NationBaseAidBlock,
  NationBattleFundBlock,
  NationCouncilBlock,
  NationEnemyBlock,
  NationEnemyDoctrinesBlock,
  NationEnemyEconomyBlock,
  NationEnemyIntelBlock,
  NationHrBlock,
  NationInboxAutoBlock,
  NationInitBlock,
  NationManagerEffectsBlock,
  NationPoliciesBlock,
  NationRiskBlock,
  NationStorytellerAdminBlock,
  SupplyConvoysAdminBlock,
  NationSwitchesBlock,
  NationWithdrawBlock,
  NationWpExchangeBlock,
  StarterGrantFactionFundsBlock,
} from './admin/NationAdminBlocks';
import { NationIntelMerchantAdminBlock } from './admin/NationIntelMerchantAdminBlock';
import { FleetEventsAdminBlock } from './admin/FleetEventsAdminBlock';
import { GearMarketAdminBlock } from './admin/GearMarketAdminBlock';
import {
  sanitizeBattleSizeOverride,
  sanitizeMaxUnitsPerSide,
} from '../engine/battleSize';
import {
  AdminSection,
  AdminSectionsProvider,
  AdminSectionsToolbar,
  useAdminSections,
} from './admin/AdminSection';
import { AdminSearch } from './admin/AdminSearch';
import { AdminGroup } from './admin/AdminGroup';
import { ModuleDropAdminBlock } from './ModuleDropAdminBlock';
import {
  ACTIVE_SLOTS_HARD_MAX,
  BALANCE_CONFIG,
  getActiveSlotUnlockGearLevel,
  getEffectiveSkillMaxLevel,
  getMaxLevel,
  getUnlockedActiveSlots,
  getUnlockedPassiveSlots,
  MAX_RESTORE_PCT_CAP,
  MAX_SKILL_MAX_LEVEL,
  MIN_RESTORE_PCT_CAP,
  MIN_SKILL_MAX_LEVEL,
  sanitizeActiveSlotsConfig,
  sanitizeFluxTransferConfig,
  sanitizeMaxLevel,
  sanitizePassiveScaleAfter5,
  sanitizePassiveSlotsConfig,
  sanitizeRestorePctCap,
  sanitizeSkillMaxLevel,
  sanitizeSpEconomyConfig,
  sanitizeStealthConfig,
} from '../data/balance';
import { MECH_CLASS_LIST } from '../data/classes';
import {
  cloneFormationConfig,
  DEFAULT_FORMATION_CONFIG,
  FORMATION_ROWS,
} from '../data/formationConfig';
import { EQUIPMENT_SLOTS, ITEM_TEMPLATES } from '../data/items';
import { SECTORS_CATALOG } from '../data/maps';
import {
  cloneStarterSetConfig,
  DEFAULT_STARTER_SET_CONFIG,
} from '../data/starterConfig';
import {
  getClassName,
  getRarityLabel,
  getSectorName,
  getSlotLabel,
  useI18n,
} from '../i18n';
import { canAccessAdminCp, isPublicBuild } from '../lib/firebase';
import { useCloudConfigStore } from '../store/useCloudConfigStore';
import { ENABLE_ADMIN_CP, useGameStore } from '../store/useGameStore';
import { getSupplyStackCap } from '../engine/supplies';
import {
  computeShieldRegenPreview,
  sanitizeShieldCrackedMult,
  sanitizeShieldCrackedTurns,
  sanitizeShieldDamageOverrides,
  sanitizeShieldRegenConfig,
} from '../engine/shieldRegen';
import {
  MAX_SUPPLY_SHOP_MAX_REFRESHES,
  MAX_SUPPLY_SHOP_REFRESH_BASE_COST,
  MAX_SUPPLY_SHOP_TYPES,
  MAX_SUPPLY_WP_DUP_WEIGHT,
  MAX_SUPPLY_WP_MAX_COPIES,
  MAX_SUPPLY_WP_MIN_TIER,
  MAX_SUPPLY_WP_PRICE_DIVISOR,
  MIN_SUPPLY_SHOP_MAX_REFRESHES,
  MIN_SUPPLY_SHOP_QTY,
  MIN_SUPPLY_SHOP_REFRESH_BASE_COST,
  MIN_SUPPLY_SHOP_TYPES,
  MIN_SUPPLY_WP_DUP_WEIGHT,
  MIN_SUPPLY_WP_MAX_COPIES,
  MIN_SUPPLY_WP_MIN_TIER,
  MIN_SUPPLY_WP_PRICE_DIVISOR,
  getWpShopRefreshNthCost,
  getWpShopRefreshPaidTotalCost,
  sanitizeSupplyShopConfig,
  sanitizeSupplyShopExtraConfig,
  sanitizeWpShopRefreshConfig,
} from '../engine/shop';
import {
  DEFAULT_NOTICE_DURATION_SEC,
  getBoxCapacity,
  MAX_BOX_CAPACITY,
  MAX_WAREHOUSE_CAPACITY,
  MIN_BOX_CAPACITY,
  MIN_WAREHOUSE_CAPACITY,
  sanitizeBattleStatusStripConfig,
  sanitizeBoxCapacity,
  sanitizeCardFramesPerRowDesktop,
  sanitizeCardFramesPerRowPhone,
  sanitizeLogExpandedRecentRounds,
  sanitizeNoticeDurationSec,
  sanitizeWarehouseCapacity,
} from '../engine/migration';
import {
  DEFAULT_BANNER_OPACITY_PCT,
  MAX_BANNER_OPACITY_PCT,
  MIN_BANNER_OPACITY_PCT,
  sanitizeBannerOpacityPct,
} from '../utils/bannerStyle';
import {
  MAX_MAX_STEP2_PER_TURN,
  MIN_MAX_STEP2_PER_TURN,
  sanitizeTurnPhaseConfig,
} from '../engine/turnPhase';
import {
  MAX_PRESTAGE_COUNTDOWN_SEC,
  MAX_PRESTAGE_GROUP_FROM_SIZE,
  MIN_PRESTAGE_COUNTDOWN_SEC,
  MIN_PRESTAGE_GROUP_FROM_SIZE,
  sanitizePrestageConfig,
} from '../engine/prestage';
import { AdminCapacityField } from './AdminCapacityField';
import { PirateAdminBlock } from './admin/PirateAdminBlock';
import {
  CARD_POPUP_END_SCALE_MAX_PCT,
  CARD_POPUP_END_SCALE_MIN_PCT,
  CARD_POPUP_FONT_MAX_LIMIT_PX,
  CARD_POPUP_FONT_MIN_LIMIT_PX,
  CARD_POPUP_LANE_KINDS,
  CARD_POPUP_START_SCALE_MAX_PCT,
  CARD_POPUP_START_SCALE_MIN_PCT,
  CARD_POPUP_ZONE_MAX_PCT,
  CARD_POPUP_ZONE_MIN_PCT,
  CARD_POPUP_ZONE_SLOTS,
  DEFAULT_CARD_POPUP_FONT_MAX_PX,
  DEFAULT_CARD_POPUP_FONT_MIN_PX,
  DEFAULT_CARD_POPUP_FONT_NORMAL_PX,
  DEFAULT_CARD_POPUP_LANE_MAP,
  DEFAULT_CARD_POPUP_LANES_ENABLED,
  resolveCardPopupConfig,
  sanitizeCardPopupEndScalePct,
  sanitizeCardPopupFlightMs,
  sanitizeCardPopupFontSizes,
  sanitizeCardPopupMaxConcurrent,
  sanitizeCardPopupStaggerMs,
  sanitizeCardPopupStartScalePct,
  sanitizeCardPopupZoneHeightPct,
  sanitizeCardPopupZoneWidthPct,
  type CardPopupLaneKind,
  type CardPopupLaneSlot,
} from '../utils/cardPopupQueue';
import {
  resolveRadarPopupConfig,
  sanitizeRadarPopupBigMaxUnits,
  sanitizeRadarPopupLargeScalePct,
  sanitizeRadarPopupSmallScalePct,
  sanitizeRadarPopupStartScalePct,
} from '../utils/radarPopup';
import type {
  BattleSize,
  CombatRow,
  EquipmentSlot,
  ItemRarity,
  MechClassId,
} from '../types/game';
import {
  clearErrorLogs,
  getErrorLogs,
  subscribeErrorLogs,
  type AppErrorLogEntry,
} from '../utils/errorLog';
import { ClassIcon, SlotIcon } from './GameIcons';
import {
  BUILTIN_STATUS_DISPLAY_DEFAULTS,
  clampPlayerStatusRows,
  clampStatusAreaRows,
  DEFAULT_STATUS_CHIP_SIZE,
  resolveStatusChipSizeSpec,
  sanitizeStatusChipSize,
  STATUS_CHIP_SIZE_OPTIONS,
} from '../utils/statusDisplayPrefs';
import type {
  StatusBadgeLayout,
  StatusChipSizeSetting,
  StatusDisplayDefaults,
} from '../types/game';

type AdminTab =
  | 'pilot'
  | 'items'
  | 'starter'
  | 'shop'
  | 'skills'
  | 'battle'
  | 'display'
  | 'campaign'
  | 'baselife'
  | 'nation'
  | 'events'
  | 'formation'
  | 'system';

interface AdminTabBarItem {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
  color: string;
}

function AdminTabBar({
  tabs,
  activeTab,
  onSelectTab,
}: {
  tabs: AdminTabBarItem[];
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
}) {
  const sectionsCtx = useAdminSections();
  return (
    <div className="px-3 py-2 border-b border-slate-800 bg-[#0C1320] flex flex-wrap gap-1.5 shrink-0">
      {tabs.map((tb) => {
        const Icon = tb.icon;
        const active = activeTab === tb.id;
        return (
          <button
            key={tb.id}
            type="button"
            data-testid={`admin-tab-${tb.id}`}
            onClick={() => {
              sectionsCtx?.clearFocus();
              onSelectTab(tb.id);
            }}
            style={{ '--admin-accent': tb.color } as CSSProperties}
            className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              active
                ? 'border-[var(--admin-accent)] bg-[color-mix(in_srgb,var(--admin-accent)_20%,transparent)] text-[var(--admin-accent)]'
                : 'border-slate-800 border-b-2 border-b-[var(--admin-accent)] bg-slate-900/80 text-slate-400 hover:text-slate-100'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0 text-[var(--admin-accent)]" />
            <span>{tb.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const RARITY_LIST: ItemRarity[] = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
];

function CardPopupZoneDraftInput({
  label,
  value,
  testId,
  sanitize,
  onCommit,
}: {
  label: string;
  value: number;
  testId: string;
  sanitize: (raw: unknown) => number;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string>(() => String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const trimmed = draft.trim();
    const num = trimmed === '' ? Number.NaN : Number(trimmed);
    const rounded = Math.round(num);
    if (
      !Number.isFinite(num) ||
      rounded < CARD_POPUP_ZONE_MIN_PCT ||
      rounded > CARD_POPUP_ZONE_MAX_PCT
    ) {
      setDraft(String(value));
      return;
    }
    const clean = sanitize(rounded);
    setDraft(String(clean));
    if (clean !== value) {
      onCommit(clean);
    }
  };

  return (
    <label className="space-y-1 block">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 truncate">{label}</span>
        <span className="text-[10px] font-mono-nums text-slate-500 shrink-0">
          {CARD_POPUP_ZONE_MIN_PCT}-{CARD_POPUP_ZONE_MAX_PCT}
        </span>
      </div>
      <input
        type="number"
        data-testid={testId}
        min={CARD_POPUP_ZONE_MIN_PCT}
        max={CARD_POPUP_ZONE_MAX_PCT}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
        className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
      />
    </label>
  );
}

function LogExpandedRoundsDraftInput({
  value,
  onCommit,
}: {
  value: number;
  onCommit: (next: number) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string>(() => String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const trimmed = draft.trim();
  const previewN =
    trimmed === '' ? 1 : sanitizeLogExpandedRecentRounds(trimmed);
  const previewPrev = Math.max(0, previewN - 1);

  const handleLeave = (rawValue: string) => {
    const clean = sanitizeLogExpandedRecentRounds(rawValue);
    setDraft(String(clean));
    if (clean !== value) {
      onCommit(clean);
    }
  };

  return (
    <div className="space-y-1.5 min-w-0 max-w-full">
      <label className="space-y-1 block min-w-0 max-w-full">
        <span className="text-[11px] text-slate-300 block">
          {t('admin.logExpandedRecentRounds')}
        </span>
        <input
          type="number"
          data-testid="admin-log-expanded-rounds-input"
          min={1}
          step={1}
          value={draft}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw.trim() !== '') {
              const parsed = Number(raw);
              if (Number.isFinite(parsed) && parsed >= 1) {
                const floored = Math.floor(parsed);
                if (floored !== value) {
                  onCommit(floored);
                }
              }
            }
          }}
          onBlur={(e) => handleLeave(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          className="w-full sm:w-40 max-w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
        />
      </label>
      <AdminFieldHint
        testId="admin-hint-log-rounds-recent"
        text={t('admin.hint.log-rounds.recent')}
      />
      <p
        data-testid="admin-log-expanded-rounds-example"
        className="text-[11px] text-slate-400 break-words"
      >
        {t('admin.logExpandedRecentRoundsExample', {
          n: previewN,
          prev: previewPrev,
        })}
      </p>
    </div>
  );
}

function CardFramesPerRowDraftInput({
  label,
  value,
  refWidthPx,
  testId,
  exampleTestId,
  warningTestId,
  hintText,
  hintTestId,
  sanitize,
  onCommit,
}: {
  label: string;
  value: number;
  refWidthPx: number;
  testId: string;
  exampleTestId: string;
  warningTestId: string;
  hintText?: string;
  hintTestId?: string;
  sanitize: (raw: unknown) => number;
  onCommit: (next: number) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string>(() => String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const trimmed = draft.trim();
  const previewN = trimmed === '' ? 1 : sanitize(trimmed);
  const estPx = Math.max(
    1,
    Math.floor((refWidthPx - 12 - (previewN - 1) * 4) / previewN)
  );
  const isTooNarrow = estPx < 110;

  const handleLeave = (rawValue: string) => {
    const clean = sanitize(rawValue);
    setDraft(String(clean));
    if (clean !== value) {
      onCommit(clean);
    }
  };

  return (
    <div className="space-y-1 min-w-0 max-w-full">
      <label className="space-y-1 block min-w-0 max-w-full">
        <span className="text-[11px] text-slate-300 block">{label}</span>
        <input
          type="number"
          data-testid={testId}
          min={1}
          step={1}
          value={draft}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (raw.trim() !== '') {
              const parsed = Number(raw);
              if (Number.isFinite(parsed) && parsed >= 1) {
                const floored = Math.floor(parsed);
                if (floored !== value) {
                  onCommit(floored);
                }
              }
            }
          }}
          onBlur={(e) => handleLeave(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          className="w-full sm:w-40 max-w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
        />
      </label>
      {hintText && <AdminFieldHint testId={hintTestId} text={hintText} />}
      <p
        data-testid={exampleTestId}
        className="text-[11px] text-slate-400 break-words"
      >
        {t('admin.cardFramesPerRowExample', { n: previewN, px: estPx })}
      </p>
      {isTooNarrow && (
        <p
          data-testid={warningTestId}
          className="text-[11px] text-amber-300 break-words"
        >
          {t('admin.cardFramesPerRowNarrowWarn')}
        </p>
      )}
    </div>
  );
}

export function AdminPanel() {
  const { lang, t } = useI18n();
  const open = useGameStore((s) => s.adminPanelOpen);
  const pilot = useGameStore((s) => s.pilot);
  const battle = useGameStore((s) => s.battle);
  const shopStock = useGameStore((s) => s.shopStock);
  const wpMarketOffers = useGameStore((s) => s.wpMarketOffers);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const setAdminPanelOpen = useGameStore((s) => s.setAdminPanelOpen);
  const adminSetGearLevel = useGameStore((s) => s.adminSetGearLevel);
  const adminAddGearExp = useGameStore((s) => s.adminAddGearExp);
  const adminSetGearUnspentPoints = useGameStore(
    (s) => s.adminSetGearUnspentPoints
  );
  const adminAddGearUnspentPoints = useGameStore(
    (s) => s.adminAddGearUnspentPoints
  );
  const adminResetGearAllocation = useGameStore(
    (s) => s.adminResetGearAllocation
  );
  const adminSetCredits = useGameStore((s) => s.adminSetCredits);
  const adminAddCredits = useGameStore((s) => s.adminAddCredits);
  const adminSetWarPoints = useGameStore((s) => s.adminSetWarPoints);
  const adminAddWarPoints = useGameStore((s) => s.adminAddWarPoints);
  const adminGenerateItems = useGameStore((s) => s.adminGenerateItems);
  const adminDeleteItems = useGameStore((s) => s.adminDeleteItems);
  const adminFillInventory = useGameStore((s) => s.adminFillInventory);
  const adminRestockShopNow = useGameStore((s) => s.adminRestockShopNow);
  const adminForceAddShopItem = useGameStore((s) => s.adminForceAddShopItem);
  const adminUnlockAllSkillsForGear = useGameStore(
    (s) => s.adminUnlockAllSkillsForGear
  );
  const adminGrantAllOpeningCards = useGameStore(
    (s) => s.adminGrantAllOpeningCards
  );
  const adminResetBattleCooldowns = useGameStore(
    (s) => s.adminResetBattleCooldowns
  );
  const adminSkipBattleToRound = useGameStore((s) => s.adminSkipBattleToRound);
  const adminSetCampaignMonth = useGameStore((s) => s.adminSetCampaignMonth);
  const adminSetBaseFaction = useGameStore((s) => s.adminSetBaseFaction);
  const adminTriggerEnemyAttack = useGameStore(
    (s) => s.adminTriggerEnemyAttack
  );
  const adminUnlockAllGears = useGameStore((s) => s.adminUnlockAllGears);
  const adminUnlockAllSectors = useGameStore((s) => s.adminUnlockAllSectors);
  const adminApplyStarterToEmptySlots = useGameStore(
    (s) => s.adminApplyStarterToEmptySlots
  );
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const adminSetRaidMk = useGameStore((s) => s.adminSetRaidMk);
  const adminSetRaidBar = useGameStore((s) => s.adminSetRaidBar);
  const adminExportSaveJson = useGameStore((s) => s.adminExportSaveJson);
  const adminImportSaveJson = useGameStore((s) => s.adminImportSaveJson);
  const forceWinBattle = useGameStore((s) => s.forceWinBattle);
  const resetCampaign = useGameStore((s) => s.resetCampaign);

  const [tab, setTab] = useState<AdminTab>('pilot');
  // Some tabs hold thousands of fields: paint the frame and a loading line first,
  // then build the tab without blocking clicks.
  const shownTab = useDeferredValue(open ? tab : null, null);
  const [targetGearId, setTargetGearId] = useState<MechClassId>(
    pilot.activeGearId
  );

  // Pilot tab inputs
  const storedMaxLevel = sanitizeMaxLevel(adminConfig.maxLevel);
  const [levelInput, setLevelInput] = useState(
    String(pilot.gears[pilot.activeGearId].level)
  );
  const [maxLevelInput, setMaxLevelInput] = useState(String(storedMaxLevel));
  const [expInput, setExpInput] = useState('500');
  const [pointsInput, setPointsInput] = useState('10');
  const [creditsInput, setCreditsInput] = useState('5000');
  const [wpInput, setWpInput] = useState('500');

  // Items tab inputs
  const [genSlot, setGenSlot] = useState<EquipmentSlot>('main_weapon');
  const [genTier, setGenTier] = useState<number>(2);
  const [genRarity, setGenRarity] = useState<ItemRarity>('epic');
  const [genReqLevel, setGenReqLevel] = useState<string>('');
  const [genQuality, setGenQuality] = useState<string>('');
  const [genQty, setGenQty] = useState<number>(3);
  const [delMaxRarity, setDelMaxRarity] = useState<ItemRarity>('common');
  const [delMaxTier, setDelMaxTier] = useState<number>(2);

  // Shop tab force-add inputs
  const [forceShopSlot, setForceShopSlot] = useState<EquipmentSlot>('main_weapon');
  const [forceShopTier, setForceShopTier] = useState<number>(3);
  const [forceShopRarity, setForceShopRarity] = useState<ItemRarity>('legendary');
  const [forceShopTpl, setForceShopTpl] = useState<string>('');

  // Battle tab skip-round input
  const [skipRoundInput, setSkipRoundInput] = useState('21');

  // Campaign tab month input
  const [monthInput, setMonthInput] = useState(String(pilot.campaignMonth));

  // System tab state
  const [importJson, setImportJson] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [errorLogs, setErrorLogs] = useState<AppErrorLogEntry[]>(() =>
    getErrorLogs()
  );

  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setTargetGearId(pilot.activeGearId);
    setLevelInput(String(pilot.gears[pilot.activeGearId].level));
    setMonthInput(String(pilot.campaignMonth));
  }, [pilot.activeGearId, pilot.gears, pilot.campaignMonth, open]);

  useEffect(() => {
    setMaxLevelInput(String(storedMaxLevel));
  }, [storedMaxLevel, open]);

  useEffect(() => {
    if (!open) return;
    setErrorLogs(getErrorLogs());
    return subscribeErrorLogs(() => {
      setErrorLogs(getErrorLogs());
    });
  }, [open]);

  const cloudIsAdmin = useCloudConfigStore((s) => s.isAdmin);
  const canViewAdminCp =
    ENABLE_ADMIN_CP && (!isPublicBuild() || cloudIsAdmin || canAccessAdminCp());

  if (!open || !canViewAdminCp) return null;

  const targetGear = pilot.gears[targetGearId] ?? pilot.gears[pilot.activeGearId];
  const flash = (msg: string) => {
    setFeedback(msg);
  };

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: LucideIcon;
    color: string;
  }> = [
    {
      id: 'pilot',
      label: t('admin.tab.pilot'),
      icon: ADMIN_TAB_META.pilot.icon,
      color: getAdminTabColor('pilot'),
    },
    {
      id: 'items',
      label: t('admin.tab.items'),
      icon: ADMIN_TAB_META.items.icon,
      color: getAdminTabColor('items'),
    },
    {
      id: 'starter',
      label: t('admin.tab.starter'),
      icon: ADMIN_TAB_META.starter.icon,
      color: getAdminTabColor('starter'),
    },
    {
      id: 'shop',
      label: t('admin.tab.shop'),
      icon: ADMIN_TAB_META.shop.icon,
      color: getAdminTabColor('shop'),
    },
    {
      id: 'skills',
      label: t('admin.tab.skills'),
      icon: ADMIN_TAB_META.skills.icon,
      color: getAdminTabColor('skills'),
    },
    {
      id: 'battle',
      label: t('admin.tab.battle'),
      icon: ADMIN_TAB_META.battle.icon,
      color: getAdminTabColor('battle'),
    },
    {
      id: 'display',
      label: t('admin.tab.display'),
      icon: ADMIN_TAB_META.display.icon,
      color: getAdminTabColor('display'),
    },
    {
      id: 'campaign',
      label: t('admin.tab.campaign'),
      icon: ADMIN_TAB_META.campaign.icon,
      color: getAdminTabColor('campaign'),
    },
    {
      id: 'baselife',
      label: t('admin.tab.baselife'),
      icon: ADMIN_TAB_META.baselife.icon,
      color: getAdminTabColor('baselife'),
    },
    {
      id: 'nation',
      label: t('admin.tab.nation'),
      icon: ADMIN_TAB_META.nation.icon,
      color: getAdminTabColor('nation'),
    },
    {
      id: 'events',
      label: t('admin.tab.events'),
      icon: ADMIN_TAB_META.events.icon,
      color: getAdminTabColor('events'),
    },
    {
      id: 'formation',
      label: t('admin.tab.formation'),
      icon: ADMIN_TAB_META.formation.icon,
      color: getAdminTabColor('formation'),
    },
    {
      id: 'system',
      label: t('admin.tab.system'),
      icon: ADMIN_TAB_META.system.icon,
      color: getAdminTabColor('system'),
    },
  ];

  const starterCfg = adminConfig.starterSet ?? DEFAULT_STARTER_SET_CONFIG;

  const handleCopyExport = async () => {
    const json = adminExportSaveJson();
    try {
      await navigator.clipboard.writeText(json);
      flash(t('error.copiedBtn'));
    } catch {
      setImportJson(json);
      flash(t('admin.systemExportCopy'));
    }
  };

  const handleDownloadExport = () => {
    const json = adminExportSaveJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dream_ace_save_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash(t('admin.systemExportDownload'));
  };

  const handleImportSave = () => {
    const res = adminImportSaveJson(importJson);
    if (res.ok) {
      flash(t('admin.systemImportOk'));
      setImportJson('');
    } else {
      flash(t('admin.systemImportErr', { err: res.error ?? 'Unknown' }));
    }
  };

  const forceSlotTemplates = ITEM_TEMPLATES.filter(
    (tpl) => tpl.slot === forceShopSlot
  );

  const tabLabels = Object.fromEntries(
    tabs.map((tb) => [tb.id, tb.label])
  ) as Record<AdminTab, string>;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('admin.title')}
    >
      <div className="w-full sm:max-w-4xl h-[92dvh] sm:h-[85dvh] rounded-t-2xl sm:rounded-xl border border-amber-500/40 bg-[#0A101B] text-slate-100 shadow-2xl flex flex-col overflow-hidden">
        <AdminSectionsProvider>
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-800 bg-[#0E1624] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sliders className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold tracking-wide text-amber-300 truncate">
                {t('admin.title')}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {t('admin.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdminPanelOpen(false)}
            aria-label={t('admin.close')}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search box directly above tab bar */}
        <AdminSearch onSelectTab={setTab} tabLabels={tabLabels} />

        {/* Wrapped Icon Tab Bar (NO horizontal scrollbar) */}
        <AdminTabBar tabs={tabs} activeTab={tab} onSelectTab={setTab} />

        <AdminServerSaveBar onFlash={flash} />

        {/* Feedback Toast Bar */}
        {feedback && (
          <div className="px-4 py-2 border-b border-emerald-500/30 bg-emerald-950/30 text-xs text-emerald-200 flex items-center justify-between gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{feedback}</span>
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4 pb-safe">
          {shownTab !== tab && (
            <div
              role="status"
              data-testid="admin-tab-loading"
              className="h-full min-h-[160px] flex items-center justify-center gap-2 text-sm text-slate-300"
            >
              <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
              {t('admin.tabLoading', { tab: tabLabels[tab] })}
            </div>
          )}
          {/* 1. PILOT & GEAR TAB */}
          {shownTab === 'pilot' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                {/* Target Gear Selector (always visible outside sections) */}
                <div
                  data-testid="admin-pilot-target-gear"
                  className="p-3 rounded-lg border border-slate-800 bg-[#0D1422] space-y-2 min-w-0"
                >
                  <div className="text-xs font-semibold text-slate-300">
                    {t('admin.targetGear')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MECH_CLASS_LIST.map((cls) => {
                      const g = pilot.gears[cls.id];
                      const selected = targetGearId === cls.id;
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => {
                            setTargetGearId(cls.id);
                            setLevelInput(String(g.level));
                          }}
                          className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            selected
                              ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          <ClassIcon classId={cls.id} className="w-3.5 h-3.5" />
                          <span>
                            {getClassName(lang, cls.id)} Lv.{g.level}
                            {!g.owned ? ' (Locked)' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1. Level & EXP */}
                <AdminSection
                  id="pilot-level-exp"
                  title={t('admin.pilotSection.levelExp.title')}
                  description={t('admin.pilotSection.levelExp.desc')}
                  defaultOpen
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                    <div className="p-3 rounded-lg border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-slate-300">
                          {t('admin.setLevel')} (1–{storedMaxLevel})
                        </div>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.setLevel')}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          data-testid="admin-pilot-set-level-input"
                          min={1}
                          max={storedMaxLevel}
                          value={levelInput}
                          onChange={(e) => setLevelInput(e.target.value)}
                          className="flex-1 min-w-0 h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminSetGearLevel(
                              Number(levelInput) || 1,
                              targetGearId
                            );
                            flash(
                              `${getClassName(lang, targetGearId)} → Lv.${levelInput}`
                            );
                          }}
                          className="h-9 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                        >
                          {t('admin.apply')}
                        </button>
                      </div>
                      <span
                        data-testid="admin-pilot-set-level-ex"
                        className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                      >
                        {t('admin.pilot.setLevelEx', {
                          x: levelInput.trim() || String(targetGear.level),
                        })}
                      </span>
                      {(() => {
                        const trimmed = maxLevelInput.trim();
                        const isWhole = /^\d+$/.test(trimmed);
                        const parsed = isWhole ? Number(trimmed) : Number.NaN;
                        const isValid =
                          isWhole &&
                          Number.isSafeInteger(parsed) &&
                          parsed >= 1;
                        const canApply = isValid && parsed !== storedMaxLevel;
                        const handleApplyMaxLevel = () => {
                          if (!canApply) return;
                          const nextMax = sanitizeMaxLevel(parsed);
                          adminUpdateConfig({ maxLevel: nextMax });
                          setMaxLevelInput(String(nextMax));
                          flash(`${t('admin.maxLevelLabel')}: ${nextMax}`);
                        };
                        return (
                          <div className="pt-1.5 border-t border-slate-800/80 space-y-1">
                            <label
                              htmlFor="admin-max-level-input"
                              className="text-[11px] font-semibold text-slate-300 block"
                            >
                              {t('admin.maxLevelLabel')}
                            </label>
                            <div className="flex gap-2">
                              <input
                                id="admin-max-level-input"
                                type="number"
                                data-testid="admin-max-level-input"
                                step={1}
                                value={maxLevelInput}
                                onChange={(e) =>
                                  setMaxLevelInput(e.target.value)
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleApplyMaxLevel();
                                  }
                                }}
                                className="flex-1 min-w-0 h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                              />
                              <button
                                type="button"
                                data-testid="admin-max-level-apply"
                                disabled={!canApply}
                                onClick={handleApplyMaxLevel}
                                className="h-8 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                              >
                                {t('admin.apply')}
                              </button>
                            </div>
                            <span className="text-[10px] text-slate-400 block leading-snug">
                              {t('admin.maxLevelHint')}
                            </span>
                            <span
                              data-testid="admin-pilot-max-level-ex"
                              className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                            >
                              {t('admin.pilot.maxLevelEx', {
                                x: maxLevelInput.trim() || String(storedMaxLevel),
                              })}
                            </span>
                          </div>
                        );
                      })()}
                    </div>

                    <div className="p-3 rounded-lg border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-slate-300">
                          {t('admin.addExp')}
                        </div>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.addExp')}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          data-testid="admin-pilot-add-exp-input"
                          min={1}
                          value={expInput}
                          onChange={(e) => setExpInput(e.target.value)}
                          className="flex-1 min-w-0 h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminAddGearExp(
                              Number(expInput) || 0,
                              targetGearId
                            );
                            flash(`+${expInput} EXP`);
                          }}
                          className="h-9 px-3 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                        >
                          +{expInput}
                        </button>
                      </div>
                      <span
                        data-testid="admin-pilot-add-exp-ex"
                        className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                      >
                        {t('admin.pilot.addExpEx', {
                          x: expInput.trim() || '0',
                        })}
                      </span>
                    </div>
                  </div>
                </AdminSection>

                {/* 2. Stat Points & Unlock Gears */}
                <AdminSection
                  id="pilot-stats-gears"
                  title={t('admin.pilotSection.statsGears.title')}
                  description={t('admin.pilotSection.statsGears.desc')}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                    {/* Stat Points */}
                    <div className="p-3 rounded-lg border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-slate-300">
                            {t('admin.statPoints')}
                          </span>
                          <span className="font-mono-nums text-amber-300 shrink-0">
                            {targetGear.unspentPoints} pts
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.statPoints')}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          data-testid="admin-pilot-stat-points-input"
                          min={0}
                          value={pointsInput}
                          onChange={(e) => setPointsInput(e.target.value)}
                          className="w-20 h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminSetGearUnspentPoints(
                              Number(pointsInput) || 0,
                              targetGearId
                            );
                            flash(`Points = ${pointsInput}`);
                          }}
                          className="h-9 px-3 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          Set
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            adminAddGearUnspentPoints(
                              Number(pointsInput) || 0,
                              targetGearId
                            );
                            flash(`+${pointsInput} pts`);
                          }}
                          className="h-9 px-3 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          +{pointsInput}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            adminResetGearAllocation(targetGearId);
                            flash(t('admin.resetAllocation'));
                          }}
                          className="h-9 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span
                        data-testid="admin-pilot-stat-points-ex"
                        className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                      >
                        {t('admin.pilot.statPointsEx', {
                          x: pointsInput.trim() || '0',
                        })}
                      </span>
                    </div>

                    {/* Unlock all Gears */}
                    <div className="p-3 rounded-lg border border-slate-800 bg-slate-950/60 flex flex-col justify-between gap-2 min-w-0">
                      <div className="text-xs font-semibold text-slate-300">
                        {t('admin.unlockAllGears')}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          adminUnlockAllGears();
                          flash(t('admin.unlockAllGears'));
                        }}
                        className="h-9 px-3 rounded bg-amber-500/20 border border-amber-500/60 hover:bg-amber-500/30 text-amber-200 font-semibold text-xs cursor-pointer"
                      >
                        {t('admin.unlockAllGears')} (4/4)
                      </button>
                    </div>
                  </div>
                </AdminSection>

                {/* 3. Currencies */}
                <AdminSection
                  id="pilot-currency"
                  title={t('admin.pilotSection.currency.title')}
                  description={t('admin.pilotSection.currency.desc')}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                    {/* Credits */}
                    <div className="p-3 rounded-lg border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-slate-300">
                            {t('common.credits')}
                          </span>
                          <span className="font-mono-nums text-amber-300 shrink-0">
                            {pilot.credits.toLocaleString()} CR
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.credits')}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          data-testid="admin-pilot-credits-input"
                          min={0}
                          value={creditsInput}
                          onChange={(e) => setCreditsInput(e.target.value)}
                          className="flex-1 min-w-[90px] h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminSetCredits(Number(creditsInput) || 0);
                            flash(`Credits = ${creditsInput}`);
                          }}
                          className="h-9 px-3 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Set
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            adminAddCredits(Number(creditsInput) || 0);
                            flash(`+${creditsInput} CR`);
                          }}
                          className="h-9 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                        >
                          +CR
                        </button>
                      </div>
                      <span
                        data-testid="admin-pilot-credits-ex"
                        className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                      >
                        {t('admin.pilot.creditsEx', {
                          x: creditsInput.trim() || '0',
                        })}
                      </span>
                    </div>

                    {/* War Points */}
                    <div className="p-3 rounded-lg border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-slate-300">
                            {t('common.warPoints')}
                          </span>
                          <span className="font-mono-nums text-purple-300 shrink-0">
                            {pilot.warPoints.toLocaleString()} WP
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.warPoints')}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          data-testid="admin-pilot-wp-input"
                          min={0}
                          value={wpInput}
                          onChange={(e) => setWpInput(e.target.value)}
                          className="flex-1 min-w-[90px] h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminSetWarPoints(Number(wpInput) || 0);
                            flash(`WP = ${wpInput}`);
                          }}
                          className="h-9 px-3 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          Set
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            adminAddWarPoints(Number(wpInput) || 0);
                            flash(`+${wpInput} WP`);
                          }}
                          className="h-9 px-3 rounded bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs cursor-pointer shrink-0"
                        >
                          +WP
                        </button>
                      </div>
                      <span
                        data-testid="admin-pilot-wp-ex"
                        className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                      >
                        {t('admin.pilot.wpEx', {
                          x: wpInput.trim() || '0',
                        })}
                      </span>
                    </div>
                  </div>
                </AdminSection>
              </div>
          )}

          {/* 2. ITEMS TAB */}
          {shownTab === 'items' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                {/* 0. Box & Warehouse Capacity */}
                <AdminSection
                  id="inventory-capacity"
                  title={t('admin.itemsSection.capacity.title')}
                  description={t('admin.itemsSection.capacity.desc')}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Box Capacity ("Sức chứa Hòm đồ") */}
                    <AdminCapacityField
                      label={t('admin.boxCapacity')}
                      description={t('admin.fieldDesc.boxCapacity')}
                      min={MIN_BOX_CAPACITY}
                      max={MAX_BOX_CAPACITY}
                      storedValue={getBoxCapacity(adminConfig)}
                      usedCount={pilot.inventory.length}
                      inputTestId="admin-box-capacity-input"
                      applyTestId="admin-box-capacity-apply"
                      hintTestId="admin-box-capacity-hint"
                      appliedTestId="admin-box-capacity-applied"
                      overCapTestId="admin-box-capacity-overcap"
                      overCapacityText={t('admin.boxOverCapacityHint', {
                        used: pilot.inventory.length,
                      })}
                      sanitize={sanitizeBoxCapacity}
                      onApply={(boxCapacity) => adminUpdateConfig({ boxCapacity })}
                      applyLabel={t('admin.capacityApply')}
                      rangeHintText={t('admin.capacityRangeHint', {
                        min: MIN_BOX_CAPACITY,
                        max: MAX_BOX_CAPACITY,
                      })}
                      formatAppliedText={(n) => t('admin.capacityApplied', { n })}
                      liveExampleTestId="admin-box-capacity-ex"
                      formatLiveExample={(x, used) =>
                        t('admin.items.boxCapacityEx', { x, used })
                      }
                    />

                    {/* Warehouse Capacity ("Sức chứa Kho đồ") */}
                    <AdminCapacityField
                      label={t('admin.warehouseCapacity')}
                      description={t('admin.fieldDesc.warehouseCapacity')}
                      min={MIN_WAREHOUSE_CAPACITY}
                      max={MAX_WAREHOUSE_CAPACITY}
                      storedValue={sanitizeWarehouseCapacity(
                        adminConfig.warehouseCapacity
                      )}
                      usedCount={pilot.warehouse.length}
                      inputTestId="admin-warehouse-capacity-input"
                      applyTestId="admin-warehouse-capacity-apply"
                      hintTestId="admin-warehouse-capacity-hint"
                      appliedTestId="admin-warehouse-capacity-applied"
                      overCapTestId="admin-warehouse-capacity-overcap"
                      overCapacityText={t('warehouse.overCapacityHint', {
                        used: pilot.warehouse.length,
                      })}
                      sanitize={sanitizeWarehouseCapacity}
                      onApply={(warehouseCapacity) =>
                        adminUpdateConfig({ warehouseCapacity })
                      }
                      applyLabel={t('admin.capacityApply')}
                      rangeHintText={t('admin.capacityRangeHint', {
                        min: MIN_WAREHOUSE_CAPACITY,
                        max: MAX_WAREHOUSE_CAPACITY,
                      })}
                      formatAppliedText={(n) => t('admin.capacityApplied', { n })}
                      liveExampleTestId="admin-warehouse-capacity-ex"
                      formatLiveExample={(x, used) =>
                        t('admin.items.warehouseCapacityEx', { x, used })
                      }
                    />
                  </div>
                </AdminSection>

                {/* 1. Test Item Generator (6 fields <= 8, open by default) */}
                <AdminSection
                  id="items-generator"
                  title={t('admin.itemsSection.generator.title')}
                  description={t('admin.itemsSection.generator.desc')}
                  defaultOpen
                >
                  <div className="space-y-3 min-w-0">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          Slot
                        </span>
                        <select
                          value={genSlot}
                          onChange={(e) =>
                            setGenSlot(e.target.value as EquipmentSlot)
                          }
                          className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                        >
                          {EQUIPMENT_SLOTS.map((s) => (
                            <option key={s} value={s}>
                              {getSlotLabel(lang, s)}
                            </option>
                          ))}
                        </select>
                        <AdminFieldHint
                          testId="admin-hint-items-generator-slot"
                          text={t('admin.hint.items-generator.slot')}
                        />
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          Tier
                        </span>
                        <select
                          value={genTier}
                          onChange={(e) => setGenTier(Number(e.target.value))}
                          className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                        >
                          {[1, 2, 3, 4].map((ti) => (
                            <option key={ti} value={ti}>
                              T{ti}
                            </option>
                          ))}
                        </select>
                        <AdminFieldHint
                          testId="admin-hint-items-generator-tier"
                          text={t('admin.hint.items-generator.tier')}
                        />
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          {t('inv.filterRarity')}
                        </span>
                        <select
                          value={genRarity}
                          onChange={(e) =>
                            setGenRarity(e.target.value as ItemRarity)
                          }
                          className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                        >
                          {RARITY_LIST.map((r) => (
                            <option key={r} value={r}>
                              {getRarityLabel(lang, r)}
                            </option>
                          ))}
                        </select>
                        <AdminFieldHint
                          testId="admin-hint-items-generator-rarity"
                          text={t('admin.hint.items-generator.rarity')}
                        />
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          {t('admin.itemsReqLevel')}
                        </span>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.itemsReqLevel')}
                        </span>
                        <input
                          type="number"
                          data-testid="admin-items-gen-req-level"
                          min={1}
                          max={storedMaxLevel}
                          placeholder="Auto"
                          value={genReqLevel}
                          onChange={(e) => setGenReqLevel(e.target.value)}
                          className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <span
                          data-testid="admin-items-gen-req-level-ex"
                          className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                        >
                          {t('admin.items.genReqLevelEx', {
                            x: genReqLevel.trim() || String(targetGear.level),
                          })}
                        </span>
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          {t('admin.itemsRollQuality')}
                        </span>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.itemsRollQuality')}
                        </span>
                        <input
                          type="number"
                          data-testid="admin-items-gen-quality"
                          min={1}
                          max={100}
                          placeholder="Random"
                          value={genQuality}
                          onChange={(e) => setGenQuality(e.target.value)}
                          className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <span
                          data-testid="admin-items-gen-quality-ex"
                          className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                        >
                          {t('admin.items.genQualityEx', {
                            x: genQuality.trim() || '1–100',
                          })}
                        </span>
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          Qty
                        </span>
                        <input
                          type="number"
                          data-testid="admin-items-gen-qty"
                          min={1}
                          max={100}
                          value={genQty}
                          onChange={(e) =>
                            setGenQty(
                              Math.max(
                                1,
                                Math.min(100, Number(e.target.value) || 1)
                              )
                            )
                          }
                          className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <AdminFieldHint
                          testId="admin-hint-items-generator-qty"
                          text={t('admin.hint.items-generator.qty')}
                        />
                        <span
                          data-testid="admin-items-gen-qty-ex"
                          className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                        >
                          {t('admin.items.genQtyEx', { x: genQty })}
                        </span>
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const added = adminGenerateItems(
                            genSlot,
                            genTier,
                            genRarity,
                            genQty,
                            {
                              requiredLevel:
                                genReqLevel !== ''
                                  ? Math.max(1, Number(genReqLevel) || 1)
                                  : undefined,
                              rollQuality:
                                genQuality !== ''
                                  ? Math.max(
                                      1,
                                      Math.min(100, Number(genQuality) || 50)
                                    )
                                  : undefined,
                            }
                          );
                          flash(
                            `+${added} items (${getSlotLabel(lang, genSlot)})`
                          );
                        }}
                        className="min-h-[40px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <SlotIcon slot={genSlot} className="w-3.5 h-3.5" />
                        <span>{t('admin.generateItems')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const added = adminFillInventory(50);
                          flash(
                            t('admin.itemsFilledFeedback', { count: added })
                          );
                        }}
                        className="min-h-[40px] px-3 rounded-lg border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold text-xs cursor-pointer"
                      >
                        {t('admin.itemsFill50')}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const added = adminFillInventory(100);
                          flash(
                            t('admin.itemsFilledFeedback', { count: added })
                          );
                        }}
                        className="min-h-[40px] px-3 rounded-lg border border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold text-xs cursor-pointer"
                      >
                        {t('admin.itemsFill100')}
                      </button>
                    </div>
                  </div>
                </AdminSection>

                {/* 2. Bulk Delete Tools (2 fields <= 8) */}
                <AdminSection
                  id="items-delete"
                  title={t('admin.itemsSection.delete.title')}
                  description={t('admin.itemsSection.delete.desc')}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-rose-300">
                        Inventory Cleanup ({pilot.inventory.length} items)
                      </div>
                      <span className="text-[11px] text-slate-400 leading-snug block">
                        {t('admin.fieldDesc.itemsCleanupFilter')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={delMaxRarity}
                        onChange={(e) =>
                          setDelMaxRarity(e.target.value as ItemRarity)
                        }
                        className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        {RARITY_LIST.map((r) => (
                          <option key={r} value={r}>
                            &lt;= {getRarityLabel(lang, r)}
                          </option>
                        ))}
                      </select>
                      <select
                        value={delMaxTier}
                        onChange={(e) => setDelMaxTier(Number(e.target.value))}
                        className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        {[1, 2, 3, 4].map((ti) => (
                          <option key={ti} value={ti}>
                            &lt;= T{ti}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const n = adminDeleteItems('by_filter', {
                            maxRarity: delMaxRarity,
                            maxTier: delMaxTier,
                          });
                          flash(t('admin.itemsDeletedFeedback', { count: n }));
                        }}
                        className="min-h-[36px] px-3 rounded border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('admin.itemsDeleteFiltered')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const n = adminDeleteItems('all_unequipped');
                          flash(t('admin.itemsDeletedFeedback', { count: n }));
                        }}
                        className="min-h-[36px] px-3 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('admin.itemsDeleteAll')}</span>
                      </button>
                    </div>
                  </div>
                </AdminSection>
              </div>
          )}

          {/* 2B. STARTER SET TAB */}
          {shownTab === 'starter' && tab === shownTab && (
              <div className="space-y-3 min-w-0" data-testid="admin-starter-panel">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                <AdminSection
                  id="starter-event"
                  title={t('admin.starterEvent.title')}
                  description={t('admin.starterEvent.sectionDesc')}
                  defaultOpen
                >
                  <StarterEventAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                {/* Header + Global Enable + Reset (1 field <= 8) */}
                <AdminSection
                  id="starter-general"
                  title={t('admin.starterSection.general.title')}
                  description={t('admin.starterSection.general.desc')}
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                          {t('admin.starter.title')}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                          {t('admin.starter.subtitle')}
                        </p>
                      </div>
                      <button
                        type="button"
                        data-testid="admin-starter-reset"
                        onClick={() => {
                          adminUpdateConfig({
                            starterSet: cloneStarterSetConfig(
                              DEFAULT_STARTER_SET_CONFIG
                            ),
                          });
                          flash(t('admin.starter.resetBtn'));
                        }}
                        className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t('admin.starter.resetBtn')}</span>
                      </button>
                    </div>

                    <label className="p-2.5 rounded border border-slate-800/90 bg-[#080C14] flex items-start justify-between gap-2 cursor-pointer min-w-0">
                      <span className="min-w-0 flex-1">
                        <span className="text-xs font-semibold text-slate-200 block">
                          {t('admin.starter.enabledLabel')}
                        </span>
                        <span className="text-[11px] text-slate-400 leading-snug block mt-0.5">
                          {t('admin.fieldDesc.starterEnabled')}
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        data-testid="admin-starter-enabled"
                        checked={starterCfg.enabled}
                        onChange={(e) => {
                          const next = cloneStarterSetConfig(starterCfg);
                          next.enabled = e.target.checked;
                          adminUpdateConfig({ starterSet: next });
                        }}
                        className="w-4 h-4 mt-0.5 accent-amber-400 shrink-0"
                      />
                    </label>
                  </div>
                </AdminSection>

                {/* Rookie Boost ("Hỗ trợ tân thủ") + Scope (2 fields <= 8) */}
                <AdminSection
                  id="starter-boost"
                  title={t('admin.starterSection.boost.title')}
                  description={t('admin.starterSection.boost.desc')}
                >
                  <div className="space-y-3 min-w-0">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 block min-w-0">
                        <span className="text-xs font-semibold text-slate-200 block">
                          {t('admin.starter.rookieBoostLabel')} (+
                          {starterCfg.rookieBoostPct}%)
                        </span>
                        <input
                          type="number"
                          data-testid="admin-starter-boost-input"
                          min={0}
                          max={300}
                          step={5}
                          value={starterCfg.rookieBoostPct}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.min(
                                300,
                                Math.round(Number(e.target.value) || 0)
                              )
                            );
                            const next = cloneStarterSetConfig(starterCfg);
                            next.rookieBoostPct = val;
                            adminUpdateConfig({ starterSet: next });
                          }}
                          className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <span className="text-[11px] text-slate-400 block leading-snug">
                          {t('admin.starter.rookieBoostHint')}
                        </span>
                      </label>

                      <div className="space-y-1.5 min-w-0">
                        <div>
                          <div className="text-xs font-semibold text-slate-200">
                            {t('admin.starter.boostScopeLabel')}
                          </div>
                          <span className="text-[11px] text-slate-400 leading-snug block">
                            {t('admin.fieldDesc.starterBoostScope')}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <label className="flex items-center gap-2 p-2 rounded border border-slate-800 bg-[#080C14] text-xs text-slate-200 cursor-pointer">
                            <input
                              type="radio"
                              name="starter-boost-scope"
                              data-testid="admin-starter-scope-new"
                              checked={
                                starterCfg.boostScope === 'new_gears_only'
                              }
                              onChange={() => {
                                const next = cloneStarterSetConfig(starterCfg);
                                next.boostScope = 'new_gears_only';
                                adminUpdateConfig({ starterSet: next });
                              }}
                              className="accent-amber-400 shrink-0"
                            />
                            <span>{t('admin.starter.scopeNewOnly')}</span>
                          </label>
                          <label className="flex items-center gap-2 p-2 rounded border border-slate-800 bg-[#080C14] text-xs text-slate-200 cursor-pointer">
                            <input
                              type="radio"
                              name="starter-boost-scope"
                              data-testid="admin-starter-scope-fill"
                              checked={
                                starterCfg.boostScope === 'fill_empty_slots'
                              }
                              onChange={() => {
                                const next = cloneStarterSetConfig(starterCfg);
                                next.boostScope = 'fill_empty_slots';
                                adminUpdateConfig({ starterSet: next });
                              }}
                              className="accent-amber-400 shrink-0"
                            />
                            <span>{t('admin.starter.scopeFillEmpty')}</span>
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[0, 50, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            data-testid={`admin-starter-boost-preset-${pct}`}
                            onClick={() => {
                              const next = cloneStarterSetConfig(starterCfg);
                              next.rookieBoostPct = pct;
                              adminUpdateConfig({ starterSet: next });
                            }}
                            className={`h-8 px-2.5 rounded border text-xs font-mono-nums font-semibold cursor-pointer ${
                              starterCfg.rookieBoostPct === pct
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-slate-100'
                            }`}
                          >
                            +{pct}%
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        data-testid="admin-starter-apply-empty"
                        disabled={!starterCfg.enabled}
                        onClick={() => {
                          const count = adminApplyStarterToEmptySlots();
                          flash(
                            count > 0
                              ? t('admin.starter.appliedEmptyFeedback', {
                                  count,
                                })
                              : t('admin.starter.noneEmptyFeedback')
                          );
                        }}
                        className="h-9 px-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
                      >
                        {t('admin.starter.applyEmptyBtn')}
                      </button>
                    </div>
                  </div>
                </AdminSection>

                {/* Per-Slot 6 Fixed Slots Configuration (18 fields > 8) */}
                <AdminSection
                  id="starter-slots"
                  title={t('admin.starterSection.slots.title')}
                  description={t('admin.starterSection.slots.desc')}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="text-xs font-bold text-amber-300">
                      {t('admin.starter.slotsTitle')}
                    </div>
                    <div className="space-y-0.5 rounded border border-slate-800/80 bg-[#080C14]/70 px-2.5 py-2">
                      <AdminFieldHint
                        testId="admin-hint-starter-slots-template"
                        text={t('admin.hint.starter-slots.template')}
                      />
                      <AdminFieldHint
                        testId="admin-hint-starter-slots-level"
                        text={t('admin.hint.starter-slots.level')}
                      />
                      <AdminFieldHint
                        testId="admin-hint-starter-slots-quality"
                        text={t('admin.hint.starter-slots.quality')}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {EQUIPMENT_SLOTS.map((slot) => {
                        const slotCfg = starterCfg.slots[slot];
                        const slotTemplates = ITEM_TEMPLATES.filter(
                          (tpl) => tpl.slot === slot
                        );
                        return (
                          <div
                            key={slot}
                            data-testid={`admin-starter-slot-${slot}`}
                            className="p-2.5 rounded border border-slate-800 bg-[#080C14] space-y-2 min-w-0"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                              <SlotIcon
                                slot={slot}
                                className="w-3.5 h-3.5 text-sky-400 shrink-0"
                              />
                              <span>{getSlotLabel(lang, slot)}</span>
                            </div>
                            {!slotCfg ? (
                              <div className="text-xs text-slate-500 py-2">
                                —
                              </div>
                            ) : (
                              <>
                                <label className="space-y-1 block">
                                  <span className="text-[11px] text-slate-400 block">
                                    {t('admin.starter.templateLabel')}
                                  </span>
                                  <select
                                    data-testid={`admin-starter-slot-${slot}-template`}
                                    value={slotCfg.templateId}
                                    onChange={(e) => {
                                      const next =
                                        cloneStarterSetConfig(starterCfg);
                                      const baseSlot =
                                        next.slots[slot] ?? slotCfg;
                                      next.slots[slot] = {
                                        ...baseSlot,
                                        templateId: e.target.value,
                                      };
                                      adminUpdateConfig({ starterSet: next });
                                    }}
                                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                                  >
                                    {slotTemplates.map((tpl) => (
                                      <option key={tpl.id} value={tpl.id}>
                                        {lang === 'vi'
                                          ? tpl.nameVi
                                          : tpl.nameEn}{' '}
                                        (T{tpl.tier}
                                        {tpl.classRestriction
                                          ? ` · ${getClassName(lang, tpl.classRestriction)}`
                                          : ''}
                                        )
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                  <label className="space-y-1 block">
                                    <span className="text-[11px] text-slate-400 block">
                                      {t('admin.starter.levelLabel')}
                                    </span>
                                    <input
                                      type="number"
                                      data-testid={`admin-starter-slot-${slot}-level`}
                                      min={1}
                                      max={getMaxLevel()}
                                      value={slotCfg.level}
                                      onChange={(e) => {
                                        const lv = Math.max(
                                          1,
                                          Math.min(
                                            getMaxLevel(),
                                            Math.floor(
                                              Number(e.target.value) || 1
                                            )
                                          )
                                        );
                                        const next =
                                          cloneStarterSetConfig(starterCfg);
                                        const baseSlot =
                                          next.slots[slot] ?? slotCfg;
                                        next.slots[slot] = {
                                          ...baseSlot,
                                          level: lv,
                                        };
                                        adminUpdateConfig({ starterSet: next });
                                      }}
                                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                    />
                                    <span
                                      data-testid={`admin-starter-slot-${slot}-level-ex`}
                                      className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                                    >
                                      {t('admin.starterSlots.levelEx', {
                                        x: slotCfg.level,
                                      })}
                                    </span>
                                  </label>
                                  <label className="space-y-1 block">
                                    <span className="text-[11px] text-slate-400 block">
                                      {t('admin.starter.qualityLabel')}
                                    </span>
                                    <input
                                      type="number"
                                      data-testid={`admin-starter-slot-${slot}-quality`}
                                      min={1}
                                      max={100}
                                      value={slotCfg.quality}
                                      onChange={(e) => {
                                        const q = Math.max(
                                          1,
                                          Math.min(
                                            100,
                                            Math.round(
                                              Number(e.target.value) || 1
                                            )
                                          )
                                        );
                                        const next =
                                          cloneStarterSetConfig(starterCfg);
                                        const baseSlot =
                                          next.slots[slot] ?? slotCfg;
                                        next.slots[slot] = {
                                          ...baseSlot,
                                          quality: q,
                                        };
                                        adminUpdateConfig({ starterSet: next });
                                      }}
                                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                    />
                                    <span
                                      data-testid={`admin-starter-slot-${slot}-quality-ex`}
                                      className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                                    >
                                      {t('admin.starterSlots.qualityEx', {
                                        x: slotCfg.quality,
                                      })}
                                    </span>
                                  </label>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </AdminSection>

                <AdminSection
                  id="starter-grant-funds"
                  title={t('admin.starterSection.grantFunds.title')}
                  description={t('admin.starterSection.grantFunds.desc')}
                >
                  <StarterGrantFactionFundsBlock onFlash={flash} />
                </AdminSection>
              </div>
          )}

          {/* 3. SHOP TAB */}
          {shownTab === 'shop' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                <AdminGroup id="shop-goods">
                {/* 1. Stock, Price & Rarity Weights (8 fields <= 8, open by default) */}
                <AdminSection
                  id="shop-stock"
                  title={t('admin.shopSection.stock.title')}
                  description={t('admin.shopSection.stock.desc')}
                  defaultOpen
                >
                  <div className="space-y-3 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-slate-300 font-mono-nums">
                        Credits Stock: {shopStock.filter((i) => !i.soldOut).length}
                        /{shopStock.length} · WP Offers:{' '}
                        {wpMarketOffers.filter((o) => !o.soldOut).length}/
                        {wpMarketOffers.length}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          adminRestockShopNow();
                          flash(t('admin.shopRestockNow'));
                        }}
                        className="min-h-[38px] px-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{t('admin.shopRestockNow')}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          {t('admin.shopMinStock')} (1–10)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={adminConfig.shopMinStock}
                          onChange={(e) => {
                            const val = Math.max(
                              1,
                              Math.min(10, Number(e.target.value) || 1)
                            );
                            adminUpdateConfig({
                              shopMinStock: val,
                              shopMaxStock: Math.max(
                                val,
                                adminConfig.shopMaxStock
                              ),
                            });
                          }}
                          className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <AdminFieldHint
                          testId="admin-hint-shop-stock-minStock"
                          text={t('admin.hint.shop-stock.minStock')}
                        />
                        <span
                          data-testid="admin-shop-stock-min-ex"
                          className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                        >
                          {t('admin.shopStock.minStockEx', {
                            x: adminConfig.shopMinStock,
                          })}
                        </span>
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          {t('admin.shopMaxStock')} (1–10)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={adminConfig.shopMaxStock}
                          onChange={(e) => {
                            const val = Math.max(
                              adminConfig.shopMinStock,
                              Math.min(10, Number(e.target.value) || 10)
                            );
                            adminUpdateConfig({ shopMaxStock: val });
                          }}
                          className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <AdminFieldHint
                          testId="admin-hint-shop-stock-maxStock"
                          text={t('admin.hint.shop-stock.maxStock')}
                        />
                        <span
                          data-testid="admin-shop-stock-max-ex"
                          className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                        >
                          {t('admin.shopStock.maxStockEx', {
                            x: adminConfig.shopMaxStock,
                          })}
                        </span>
                      </label>

                      <label className="space-y-1 block min-w-0">
                        <span className="text-[11px] text-slate-300 font-medium block">
                          {t('admin.shopPriceMult')} (
                          {adminConfig.shopPriceMultiplier}x)
                        </span>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.shopPriceMultiplier')}
                        </span>
                        <input
                          type="number"
                          step={0.1}
                          min={0.1}
                          max={5}
                          value={adminConfig.shopPriceMultiplier}
                          onChange={(e) =>
                            adminUpdateConfig({
                              shopPriceMultiplier: Math.max(
                                0.1,
                                Math.min(5, Number(e.target.value) || 1)
                              ),
                            })
                          }
                          className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <span
                          data-testid="admin-shop-stock-price-mult-ex"
                          className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                        >
                          {t('admin.shopStock.priceMultEx', {
                            val: Math.round(
                              1000 * adminConfig.shopPriceMultiplier
                            ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                          })}
                        </span>
                      </label>
                    </div>

                    {/* Rarity Weights */}
                    <div className="space-y-1.5">
                      <div>
                        <div className="text-[11px] text-slate-300 font-medium">
                          {t('admin.shopRarityWeights')}
                        </div>
                        <span className="text-[11px] text-slate-400 leading-snug block">
                          {t('admin.fieldDesc.shopRarityWeights')}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {RARITY_LIST.map((r) => (
                          <label key={r} className="space-y-1 block">
                            <span className="text-[10px] uppercase text-slate-400 block">
                              {getRarityLabel(lang, r)}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={adminConfig.shopRarityWeights[r]}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  shopRarityWeights: {
                                    ...adminConfig.shopRarityWeights,
                                    [r]: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  },
                                })
                              }
                              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <span
                              data-testid={`admin-shop-stock-rarity-${r}-ex`}
                              className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                            >
                              {t('admin.shopStock.rarityWeightEx', {
                                x: adminConfig.shopRarityWeights[r],
                              })}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </AdminSection>

                {/* 1b. WP Market Refresh pricing (TEXT-FIX-1 C4, collapsed by default) */}
                <AdminSection
                  id="shop-wp-refresh"
                  title={t('admin.shopSection.wpRefresh.title')}
                  description={t('admin.shopSection.wpRefresh.desc')}
                >
                  {(() => {
                    const wpRefreshCfg = sanitizeWpShopRefreshConfig(
                      adminConfig.wpRefresh
                    );
                    const totalPaidWp =
                      getWpShopRefreshPaidTotalCost(wpRefreshCfg);
                    const ex15Cost = getWpShopRefreshNthCost(15, wpRefreshCfg);
                    const n1 = wpRefreshCfg.freeRefresh + 1;
                    const n2 = wpRefreshCfg.freeRefresh + 2;
                    const c1 = getWpShopRefreshNthCost(n1, wpRefreshCfg);
                    const c2 = getWpShopRefreshNthCost(n2, wpRefreshCfg);
                    const updateWpRefresh = (
                      patch: Partial<typeof wpRefreshCfg>
                    ) => {
                      adminUpdateConfig({
                        wpRefresh: sanitizeWpShopRefreshConfig({
                          ...wpRefreshCfg,
                          ...patch,
                        }),
                      });
                    };
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                        <label className="space-y-1 block min-w-0">
                          <span className="text-[11px] text-slate-300 font-medium block">
                            {t('admin.wpRefresh.maxRefresh')}
                          </span>
                          <input
                            type="number"
                            min={0}
                            data-testid="admin-wp-refresh-max"
                            value={wpRefreshCfg.maxRefresh}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              updateWpRefresh({
                                maxRefresh: Number.isFinite(raw)
                                  ? Math.max(0, Math.floor(raw))
                                  : 0,
                              });
                            }}
                            className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <AdminFieldHint
                            testId="admin-hint-shop-wp-refresh-maxRefresh"
                            text={t('admin.hint.shop-wp-refresh.maxRefresh')}
                          />
                          <span
                            data-testid="admin-wp-refresh-max-ex"
                            className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                          >
                            {wpRefreshCfg.maxRefresh <= wpRefreshCfg.freeRefresh
                              ? t('admin.wpRefresh.maxExFreeOnly', {
                                  max: wpRefreshCfg.maxRefresh,
                                })
                              : t('admin.wpRefresh.maxExPaid', {
                                  max: wpRefreshCfg.maxRefresh,
                                  paidStart: wpRefreshCfg.freeRefresh + 1,
                                  total: totalPaidWp.toLocaleString(
                                    lang === 'vi' ? 'vi-VN' : 'en-US'
                                  ),
                                })}
                          </span>
                        </label>

                        <label className="space-y-1 block min-w-0">
                          <span className="text-[11px] text-slate-300 font-medium block">
                            {t('admin.wpRefresh.freeRefresh')}
                          </span>
                          <input
                            type="number"
                            min={0}
                            data-testid="admin-wp-refresh-free"
                            value={wpRefreshCfg.freeRefresh}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              updateWpRefresh({
                                freeRefresh: Number.isFinite(raw)
                                  ? Math.max(0, Math.floor(raw))
                                  : 0,
                              });
                            }}
                            className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <AdminFieldHint
                            testId="admin-hint-shop-wp-refresh-freeRefresh"
                            text={t('admin.hint.shop-wp-refresh.freeRefresh')}
                          />
                          <span
                            data-testid="admin-wp-refresh-free-ex"
                            className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                          >
                            {wpRefreshCfg.freeRefresh <= 0
                              ? t('admin.wpRefresh.freeExNone')
                              : t('admin.wpRefresh.freeEx', {
                                  free: wpRefreshCfg.freeRefresh,
                                  next: wpRefreshCfg.freeRefresh + 1,
                                })}
                          </span>
                        </label>

                        <label className="space-y-1 block min-w-0">
                          <span className="text-[11px] text-slate-300 font-medium block">
                            {t('admin.wpRefresh.basePrice')}
                          </span>
                          <input
                            type="number"
                            min={0}
                            data-testid="admin-wp-refresh-base"
                            value={wpRefreshCfg.basePrice}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              updateWpRefresh({
                                basePrice: Number.isFinite(raw)
                                  ? Math.max(0, Math.floor(raw))
                                  : 0,
                              });
                            }}
                            className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <AdminFieldHint
                            testId="admin-hint-shop-wp-refresh-basePrice"
                            text={t('admin.hint.shop-wp-refresh.basePrice')}
                          />
                          <span
                            data-testid="admin-wp-refresh-base-ex"
                            className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                          >
                            {t('admin.wpRefresh.baseEx15', {
                              cost: ex15Cost.toLocaleString(
                                lang === 'vi' ? 'vi-VN' : 'en-US'
                              ),
                            })}
                          </span>
                        </label>

                        <label className="space-y-1 block min-w-0">
                          <span className="text-[11px] text-slate-300 font-medium block">
                            {t('admin.wpRefresh.stepPrice')}
                          </span>
                          <input
                            type="number"
                            min={0}
                            data-testid="admin-wp-refresh-step"
                            value={wpRefreshCfg.stepPrice}
                            onChange={(e) => {
                              const raw = Number(e.target.value);
                              updateWpRefresh({
                                stepPrice: Number.isFinite(raw)
                                  ? Math.max(0, Math.floor(raw))
                                  : 0,
                              });
                            }}
                            className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <AdminFieldHint
                            testId="admin-hint-shop-wp-refresh-stepPrice"
                            text={t('admin.hint.shop-wp-refresh.stepPrice')}
                          />
                          <span
                            data-testid="admin-wp-refresh-step-ex"
                            className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                          >
                            {t('admin.wpRefresh.stepEx', {
                              n1,
                              c1,
                              n2,
                              c2,
                              step: wpRefreshCfg.stepPrice,
                            })}
                          </span>
                        </label>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 11c2. Item Price Table (PRICE-1a) */}
                <AdminSection
                  id="price-table"
                  title={t('admin.battleSection.priceTable.title')}
                  description={t('admin.battleSection.priceTable.desc')}
                >
                  <PriceTableAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>

                {/* 3. Module Drop Weights (12 fields > 8) */}
                <AdminSection
                  id="shop-module-drop"
                  title={t('admin.shopSection.moduleDrop.title')}
                  description={t('admin.shopSection.moduleDrop.desc')}
                >
                  <ModuleDropAdminBlock />
                </AdminSection>

                {/* 2. Force-add specific item (4 fields <= 8) */}
                <AdminSection
                  id="shop-force-add"
                  title={t('admin.shopSection.forceAdd.title')}
                  description={t('admin.shopSection.forceAdd.desc')}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="text-xs font-bold text-amber-300">
                      {t('admin.shopForceAdd')}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <select
                        value={forceShopSlot}
                        onChange={(e) => {
                          setForceShopSlot(e.target.value as EquipmentSlot);
                          setForceShopTpl('');
                        }}
                        className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        {EQUIPMENT_SLOTS.map((s) => (
                          <option key={s} value={s}>
                            {getSlotLabel(lang, s)}
                          </option>
                        ))}
                      </select>
                      <select
                        value={forceShopTpl}
                        onChange={(e) => setForceShopTpl(e.target.value)}
                        className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        <option value="">Any Template</option>
                        {forceSlotTemplates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {lang === 'vi' ? tpl.nameVi : tpl.nameEn}
                          </option>
                        ))}
                      </select>
                      <select
                        value={forceShopTier}
                        onChange={(e) =>
                          setForceShopTier(Number(e.target.value))
                        }
                        className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        {[1, 2, 3, 4].map((ti) => (
                          <option key={ti} value={ti}>
                            T{ti}
                          </option>
                        ))}
                      </select>
                      <select
                        value={forceShopRarity}
                        onChange={(e) =>
                          setForceShopRarity(e.target.value as ItemRarity)
                        }
                        className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                      >
                        {RARITY_LIST.map((r) => (
                          <option key={r} value={r}>
                            {getRarityLabel(lang, r)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <AdminFieldHint
                      testId="admin-hint-shop-force-add-selectors"
                      text={t('admin.hint.shop-force-add.selectors')}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        adminForceAddShopItem({
                          templateId: forceShopTpl || undefined,
                          slot: forceShopSlot,
                          tier: forceShopTier,
                          rarity: forceShopRarity,
                        });
                        flash(t('admin.shopForceAddBtn'));
                      }}
                      className="min-h-[38px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      {t('admin.shopForceAddBtn')}
                    </button>
                  </div>
                </AdminSection>
                </AdminGroup>

                <AdminGroup id="shop-supply">
                {/* 10. Supply Shop (>8 fields) */}
                <AdminSection
                  id="supply-shop"
                  title={t('admin.battleSection.supplyShop.title')}
                  description={t('admin.battleSection.supplyShop.desc')}
                >
                  {(() => {
                    const supCfg = sanitizeSupplyShopConfig(adminConfig);
                    const supStackCap = getSupplyStackCap(adminConfig);
                    const supExtraCfg = sanitizeSupplyShopExtraConfig(adminConfig);
                    const updateSup = (patch: Partial<typeof supCfg>) =>
                      adminUpdateConfig(
                        sanitizeSupplyShopConfig({
                          ...supCfg,
                          ...patch,
                          supplyStack: adminConfig.supplyStack,
                        })
                      );
                    const updateSupExtra = (patch: Partial<typeof supExtraCfg>) =>
                      adminUpdateConfig(
                        sanitizeSupplyShopExtraConfig({ ...supExtraCfg, ...patch })
                      );
                    const fields: Array<[keyof typeof supCfg, string, number, number, string]> = [
                      ['supplyShopMinTypes', t('admin.supplyShopMinTypes'), MIN_SUPPLY_SHOP_TYPES, MAX_SUPPLY_SHOP_TYPES, 'admin-supply-shop-min-types'],
                      ['supplyShopMaxTypes', t('admin.supplyShopMaxTypes'), MIN_SUPPLY_SHOP_TYPES, MAX_SUPPLY_SHOP_TYPES, 'admin-supply-shop-max-types'],
                      ['supplyShopMinQty', t('admin.supplyShopMinQty'), MIN_SUPPLY_SHOP_QTY, supStackCap, 'admin-supply-shop-min-qty'],
                      ['supplyShopMaxQty', t('admin.supplyShopMaxQty'), MIN_SUPPLY_SHOP_QTY, supStackCap, 'admin-supply-shop-max-qty'],
                    ];
                    const extraFields: Array<[keyof typeof supExtraCfg, string, number, number, number, string]> = [
                      ['supplyShopMaxRefreshes', t('admin.supplyShopMaxRefreshes'), MIN_SUPPLY_SHOP_MAX_REFRESHES, MAX_SUPPLY_SHOP_MAX_REFRESHES, 1, 'admin-supply-shop-max-refreshes'],
                      ['supplyShopRefreshBaseCost', t('admin.supplyShopRefreshBaseCost'), MIN_SUPPLY_SHOP_REFRESH_BASE_COST, MAX_SUPPLY_SHOP_REFRESH_BASE_COST, 100, 'admin-supply-shop-refresh-base-cost'],
                      ['supplyWpPriceDivisor', t('admin.supplyWpPriceDivisor'), MIN_SUPPLY_WP_PRICE_DIVISOR, MAX_SUPPLY_WP_PRICE_DIVISOR, 1, 'admin-supply-shop-wp-price-divisor'],
                      ['supplyWpMinTier', t('admin.supplyWpMinTier'), MIN_SUPPLY_WP_MIN_TIER, MAX_SUPPLY_WP_MIN_TIER, 1, 'admin-supply-shop-wp-min-tier'],
                      ['supplyWpDupWeight', t('admin.supplyWpDupWeight'), MIN_SUPPLY_WP_DUP_WEIGHT, MAX_SUPPLY_WP_DUP_WEIGHT, 0.05, 'admin-supply-shop-wp-dup-weight'],
                      ['supplyWpMaxCopies', t('admin.supplyWpMaxCopies'), MIN_SUPPLY_WP_MAX_COPIES, MAX_SUPPLY_WP_MAX_COPIES, 1, 'admin-supply-shop-wp-max-copies'],
                    ];
                    const supFieldHintMap: Record<keyof typeof supCfg, string> = {
                      supplyShopMinTypes: t('admin.hint.supply-shop.minTypes'),
                      supplyShopMaxTypes: t('admin.hint.supply-shop.maxTypes'),
                      supplyShopMinQty: t('admin.hint.supply-shop.minQty'),
                      supplyShopMaxQty: t('admin.hint.supply-shop.maxQty'),
                    };
                    const supFieldExMap: Record<keyof typeof supCfg, string> = {
                      supplyShopMinTypes: t('admin.supplyShop.minTypesEx', { x: supCfg.supplyShopMinTypes }),
                      supplyShopMaxTypes: t('admin.supplyShop.maxTypesEx', { x: supCfg.supplyShopMaxTypes }),
                      supplyShopMinQty: t('admin.supplyShop.minQtyEx', { x: supCfg.supplyShopMinQty }),
                      supplyShopMaxQty: t('admin.supplyShop.maxQtyEx', { x: supCfg.supplyShopMaxQty }),
                    };
                    const supExtraHintMap: Record<keyof typeof supExtraCfg, string> = {
                      supplyShopMaxRefreshes: t('admin.hint.supply-shop.maxRefreshes'),
                      supplyShopRefreshBaseCost: t('admin.hint.supply-shop.refreshBaseCost'),
                      supplyWpPriceDivisor: t('admin.hint.supply-shop.wpPriceDivisor'),
                      supplyWpMinTier: t('admin.hint.supply-shop.wpMinTier'),
                      supplyWpDupWeight: t('admin.hint.supply-shop.wpDupWeight'),
                      supplyWpMaxCopies: t('admin.hint.supply-shop.wpMaxCopies'),
                    };
                    const supExtraExMap: Record<keyof typeof supExtraCfg, string> = {
                      supplyShopMaxRefreshes: t('admin.supplyShop.maxRefreshesEx', { x: supExtraCfg.supplyShopMaxRefreshes }),
                      supplyShopRefreshBaseCost: t('admin.supplyShop.refreshBaseCostEx', {
                        x: supExtraCfg.supplyShopRefreshBaseCost.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                      }),
                      supplyWpPriceDivisor: t('admin.supplyShop.wpPriceDivisorEx', {
                        val: supExtraCfg.supplyWpPriceDivisor > 0
                          ? Math.max(1, Math.round(1000 / supExtraCfg.supplyWpPriceDivisor)).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')
                          : '0',
                      }),
                      supplyWpMinTier: t('admin.supplyShop.wpMinTierEx', { x: supExtraCfg.supplyWpMinTier }),
                      supplyWpDupWeight: t('admin.supplyShop.wpDupWeightEx', { x: supExtraCfg.supplyWpDupWeight }),
                      supplyWpMaxCopies: t('admin.supplyShop.wpMaxCopiesEx', { x: supExtraCfg.supplyWpMaxCopies }),
                    };
                    return (
                      <div data-testid="admin-supply-shop-section" className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-emerald-300">{t('admin.supplyShopTitle')}</div>
                            <p className="text-[11px] text-slate-400">{t('admin.supplyShopHint')}</p>
                          </div>
                          <button
                            type="button"
                            data-testid="admin-supply-shop-restock-btn"
                            onClick={() => { adminRestockShopNow(); flash(t('admin.supplyShopRestockNow')); }}
                            className="min-h-[36px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{t('admin.supplyShopRestockNow')}</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {fields.map(([key, label, min, max, testId]) => (
                            <label key={key} className="space-y-1 block">
                              <span className="text-[11px] text-slate-400 block">{label}</span>
                              <input
                                type="number"
                                data-testid={testId}
                                min={min}
                                max={max}
                                value={supCfg[key]}
                                onChange={(e) => updateSup({ [key]: Number(e.target.value) })}
                                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                              />
                              <AdminFieldHint
                                testId={`admin-hint-supply-shop-${key}`}
                                text={supFieldHintMap[key]}
                              />
                              <span
                                data-testid={`${testId}-ex`}
                                className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                              >
                                {supFieldExMap[key]}
                              </span>
                            </label>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          {extraFields.map(([key, label, min, max, step, testId]) => (
                            <label key={key} className="space-y-1 block">
                              <span className="text-[11px] text-slate-400 block">{label}</span>
                              <input
                                type="number"
                                data-testid={testId}
                                min={min}
                                max={max}
                                step={step}
                                value={supExtraCfg[key]}
                                onChange={(e) => updateSupExtra({ [key]: Number(e.target.value) })}
                                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                              />
                              <AdminFieldHint
                                testId={`admin-hint-supply-shop-${key}`}
                                text={supExtraHintMap[key]}
                              />
                              <span
                                data-testid={`${testId}-ex`}
                                className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                              >
                                {supExtraExMap[key]}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 11c. Supply Crates (Shop) */}
                <AdminSection
                  id="crate-shop"
                  title={t('admin.battleSection.crateShop.title')}
                  description={t('admin.battleSection.crateShop.desc')}
                >
                  <CrateShopAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>
                </AdminGroup>

                <AdminGroup id="shop-cards">
                {/* 4b-2. WP Shop Skill Cards (CARD-2) */}
                <AdminSection
                  id="card-shop"
                  title={t('admin.cardShop.title')}
                  description={t('admin.cardShop.sectionDesc')}
                >
                  <CardShopAdminBlock onFlash={flash} />
                </AdminSection>

                {/* 4c. Buff Cards (BUFFCARD-1) */}
                <AdminSection
                  id="buff-cards"
                  title={t('admin.buffCards.title')}
                  description={t('admin.buffCards.sectionDesc')}
                >
                  <BuffCardsAdminBlock onFlash={flash} />
                </AdminSection>

                {/* 4d. Card Tiers & Medals (CARD-TIERS-1) */}
                <AdminSection
                  id="card-tiers-medals"
                  title={t('admin.cardTiersMedals.title')}
                  description={t('admin.cardTiersMedals.sectionDesc')}
                >
                  <CardTiersMedalsAdminBlock onFlash={flash} />
                </AdminSection>

                {/* 4. Vouchers (already wrapped — keep id and texts) */}
                <AdminSection
                  id="vouchers"
                  title={t('admin.voucher.sectionTitle')}
                  description={t('admin.voucher.sectionDesc')}
                >
                  <VoucherAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>

                {/* 5. EXP / Credit Card Shop (CARD-SHOP-1) */}
                <AdminSection
                  id="value-card-shop"
                  title={t('admin.valueCardShop.sectionTitle')}
                  description={t('admin.valueCardShop.sectionDesc')}
                >
                  <ValueCardShopAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>
                </AdminGroup>
              </div>
          )}

          {/* 4. SKILLS TAB */}
          {shownTab === 'skills' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                {/* Target Gear Selector (always visible outside sections) */}
                <div
                  data-testid="admin-skills-target-gear"
                  className="p-3.5 rounded-lg border border-slate-800 bg-[#0D1422] space-y-2.5 min-w-0"
                >
                  <div className="text-xs font-semibold text-slate-300">
                    {t('admin.targetGear')}: {getClassName(lang, targetGearId)}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MECH_CLASS_LIST.map((cls) => (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => setTargetGearId(cls.id)}
                        className={`h-9 px-3 rounded border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          targetGearId === cls.id
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-slate-700 bg-slate-900 text-slate-300'
                        }`}
                      >
                        <ClassIcon classId={cls.id} className="w-3.5 h-3.5" />
                        <span>{getClassName(lang, cls.id)}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <AdminGroup id="skill-editor">
                {/* 4a-0. Skill Editor (A2b) */}
                <AdminSection
                  id="skill-editor"
                  title={t('admin.skillEditor.title')}
                  description={t('admin.skillEditor.sectionDesc')}
                >
                  <SkillEditorAdminBlock onFlash={flash} />
                </AdminSection>

                {/* Single block — wrapped for consistency and open by default */}
                <AdminSection
                  id="skills-actions"
                  title={t('admin.skillsSection.actions.title')}
                  description={t('admin.skillsSection.actions.desc')}
                  defaultOpen
                >
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        adminUnlockAllSkillsForGear(targetGearId, true);
                        flash(t('admin.skillsUnlockAllMax'));
                      }}
                      className="min-h-[40px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      {t('admin.skillsUnlockAllMax')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        adminUnlockAllSkillsForGear(targetGearId, false);
                        flash(t('admin.skillsUnlockAllLv1'));
                      }}
                      className="min-h-[40px] px-4 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold text-xs cursor-pointer"
                    >
                      {t('admin.skillsUnlockAllLv1')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        adminGrantAllOpeningCards();
                        flash(t('admin.skillsGrantCards'));
                      }}
                      className="min-h-[40px] px-4 rounded-lg border border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 font-semibold text-xs cursor-pointer"
                    >
                      {t('admin.skillsGrantCards')}
                    </button>
                    <button
                      type="button"
                      disabled={!battle || Boolean(battle.summary)}
                      onClick={() => {
                        adminResetBattleCooldowns();
                        flash(t('admin.skillsResetCd'));
                      }}
                      className="min-h-[40px] px-4 rounded-lg border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-200 font-semibold text-xs cursor-pointer disabled:cursor-not-allowed"
                    >
                      {t('admin.skillsResetCd')}
                    </button>
                  </div>
                </AdminSection>
                </AdminGroup>

                <AdminGroup id="skill-slots">
                {/* 3b. Active Skill Slots */}
                <AdminSection
                  id="active-slots"
                  title={t('admin.battleSection.activeSlots.title')}
                  description={t('admin.battleSection.activeSlots.desc')}
                >
                  {(() => {
                    const aSlots = sanitizeActiveSlotsConfig(
                      adminConfig.activeSlots
                    );
                    const nextUnlockLv =
                      aSlots.max <= aSlots.initial
                        ? 1
                        : getActiveSlotUnlockGearLevel(aSlots.initial, aSlots);
                    const capGearLv =
                      aSlots.max <= aSlots.initial
                        ? 1
                        : (aSlots.max - aSlots.initial) * aSlots.everyLevels;
                    return (
                      <div
                        data-testid="admin-active-slots-section"
                        className="rounded-lg border border-amber-500/30 bg-[#120F08]/70 p-3 space-y-2 min-w-0"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                          <span className="text-xs font-bold text-amber-300">
                            {t('admin.activeSlotsSection')}
                          </span>
                          <span
                            data-testid="admin-active-slots-preview"
                            className="text-[11px] font-mono-nums text-slate-300 break-words"
                          >
                            {t('admin.activeSlotsPreview', {
                              lv1: getUnlockedActiveSlots(1, aSlots),
                              lv10: getUnlockedActiveSlots(10, aSlots),
                              lv30: getUnlockedActiveSlots(30, aSlots),
                              lv50: getUnlockedActiveSlots(50, aSlots),
                            })}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-w-0">
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.activeSlotsInitial')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.activeSlotsInitial')}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={ACTIVE_SLOTS_HARD_MAX}
                              data-testid="admin-active-slots-initial"
                              value={aSlots.initial}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  activeSlots: sanitizeActiveSlotsConfig({
                                    ...aSlots,
                                    initial: raw,
                                  }),
                                });
                              }}
                              className="w-full min-w-0 h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <span
                              data-testid="admin-active-slots-initial-example"
                              className="text-[11px] font-mono-nums text-amber-300/90 leading-snug block break-words"
                            >
                              {t('admin.activeSlotsExample.initial', {
                                initial: aSlots.initial,
                                lv1: getUnlockedActiveSlots(1, aSlots),
                              })}
                            </span>
                          </label>
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.activeSlotsEveryLevels')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.activeSlotsEveryLevels')}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={50}
                              data-testid="admin-active-slots-every"
                              value={aSlots.everyLevels}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  activeSlots: sanitizeActiveSlotsConfig({
                                    ...aSlots,
                                    everyLevels: raw,
                                  }),
                                });
                              }}
                              className="w-full min-w-0 h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <span
                              data-testid="admin-active-slots-every-example"
                              className="text-[11px] font-mono-nums text-amber-300/90 leading-snug block break-words"
                            >
                              {t('admin.activeSlotsExample.everyLevels', {
                                every: aSlots.everyLevels,
                                nextLv: nextUnlockLv,
                              })}
                            </span>
                          </label>
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.activeSlotsMax')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.activeSlotsMax')}
                            </span>
                            <input
                              type="number"
                              min={aSlots.initial}
                              max={ACTIVE_SLOTS_HARD_MAX}
                              data-testid="admin-active-slots-max"
                              value={aSlots.max}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  activeSlots: sanitizeActiveSlotsConfig({
                                    ...aSlots,
                                    max: raw,
                                  }),
                                });
                              }}
                              className="w-full min-w-0 h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <span
                              data-testid="admin-active-slots-max-example"
                              className="text-[11px] font-mono-nums text-amber-300/90 leading-snug block break-words"
                            >
                              {t('admin.activeSlotsExample.max', {
                                max: aSlots.max,
                                cap: getUnlockedActiveSlots(100, aSlots),
                                capLv: capGearLv,
                              })}
                            </span>
                          </label>
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 4. Passive Skill Slots */}
                <AdminSection
                  id="passive-slots"
                  title={t('admin.battleSection.passiveSlots.title')}
                  description={t('admin.battleSection.passiveSlots.desc')}
                >
                  {(() => {
                    const pSlots = sanitizePassiveSlotsConfig(
                      adminConfig.passiveSlots
                    );
                    return (
                      <div
                        data-testid="admin-passive-slots-section"
                        className="rounded-lg border border-emerald-500/30 bg-[#08120F]/70 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-emerald-300">
                            {t('admin.passiveSlotsSection')}
                          </span>
                          <span
                            data-testid="admin-passive-slots-preview"
                            className="text-[11px] font-mono-nums text-slate-300"
                          >
                            {t('admin.passiveSlotsPreview', {
                              lv1: getUnlockedPassiveSlots(1, pSlots),
                              lv10: getUnlockedPassiveSlots(10, pSlots),
                              lv30: getUnlockedPassiveSlots(30, pSlots),
                              lv50: getUnlockedPassiveSlots(50, pSlots),
                            })}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.passiveSlotsInitial')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.passiveSlotsInitial')}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={12}
                              data-testid="admin-passive-slots-initial"
                              value={pSlots.initial}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  passiveSlots: sanitizePassiveSlotsConfig({
                                    ...pSlots,
                                    initial: raw,
                                  }),
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                          </label>
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.passiveSlotsEveryLevels')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.passiveSlotsEveryLevels')}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={50}
                              data-testid="admin-passive-slots-every"
                              value={pSlots.everyLevels}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  passiveSlots: sanitizePassiveSlotsConfig({
                                    ...pSlots,
                                    everyLevels: raw,
                                  }),
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <span
                              data-testid="admin-passive-slots-every-ex"
                              className="text-[11px] text-slate-400 leading-snug block font-mono-nums"
                            >
                              {t('admin.passiveSlotsEveryLevelsEx', {
                                x: pSlots.everyLevels,
                                nextLv: 1 + pSlots.everyLevels,
                              })}
                            </span>
                          </label>
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.passiveSlotsMax')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.passiveSlotsMax')}
                            </span>
                            <input
                              type="number"
                              min={pSlots.initial}
                              max={12}
                              data-testid="admin-passive-slots-max"
                              value={pSlots.max}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  passiveSlots: sanitizePassiveSlotsConfig({
                                    ...pSlots,
                                    max: raw,
                                  }),
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 4b. Skill Tiers (CARD-1) */}
                <AdminSection
                  id="skill-tiers"
                  title={t('admin.battleSection.skillTiers.title')}
                  description={t('admin.battleSection.skillTiers.desc')}
                >
                  <SkillTiersAdminBlock />
                </AdminSection>

                {/* 4c. Skill Limits */}
                <AdminSection
                  id="skill-limits"
                  title={t('admin.skillsSection.limits.title')}
                  description={t('admin.skillsSection.limits.desc')}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Skill Max Level (1+) */}
                    {(() => {
                      const effMax = getEffectiveSkillMaxLevel(adminConfig);
                      const factor = sanitizePassiveScaleAfter5(
                        adminConfig.passiveScaleAfter5
                      );
                      const lv10PassiveValue = Number((25 + 5 * factor * 5).toFixed(2));
                      const restoreCap = sanitizeRestorePctCap(
                        adminConfig.restorePctCap
                      );
                      const restoreCapPct = Math.round(restoreCap * 100);
                      return (
                        <>
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.skillMaxLevel')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.skillMaxLevel')}
                            </span>
                            <input
                              type="number"
                              min={MIN_SKILL_MAX_LEVEL}
                              max={MAX_SKILL_MAX_LEVEL}
                              data-testid="admin-skill-max-level"
                              value={effMax}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  skillMaxLevel: sanitizeSkillMaxLevel(raw),
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <p
                              data-testid="admin-skill-max-level-example"
                              className="text-[11px] font-mono-nums text-sky-300/90"
                            >
                              {t('admin.skillMaxLevelExample', {
                                max: effMax,
                              })}
                            </p>
                          </label>

                          {/* Passive Scale After Lv5 (0..1) */}
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.passiveScaleAfter5')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.passiveScaleAfter5')}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={1}
                              step={0.05}
                              data-testid="admin-passive-scale-after5"
                              value={factor}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  passiveScaleAfter5: sanitizePassiveScaleAfter5(raw),
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <p
                              data-testid="admin-passive-scale-after5-example"
                              className="text-[11px] font-mono-nums text-sky-300/90"
                            >
                              {t('admin.passiveScaleAfter5Example', {
                                value: lv10PassiveValue,
                              })}
                            </p>
                          </label>

                          {/* Restore Pct Cap (0.1..1) */}
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.restorePctCap')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.restorePctCap')}
                            </span>
                            <input
                              type="number"
                              min={MIN_RESTORE_PCT_CAP}
                              max={MAX_RESTORE_PCT_CAP}
                              step={0.05}
                              data-testid="admin-restore-pct-cap"
                              value={restoreCap}
                              onChange={(e) => {
                                const raw = Number(e.target.value);
                                if (!Number.isFinite(raw)) return;
                                adminUpdateConfig({
                                  restorePctCap: sanitizeRestorePctCap(raw),
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <p
                              data-testid="admin-restore-pct-cap-example"
                              className="text-[11px] font-mono-nums text-sky-300/90"
                            >
                              {t('admin.restorePctCapExample', {
                                pct: restoreCapPct,
                              })}
                            </p>
                          </label>
                        </>
                      );
                    })()}
                  </div>
                </AdminSection>
                </AdminGroup>
              </div>
          )}

          {/* 5. BATTLE TAB */}
          {shownTab === 'battle' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                <AdminGroup id="battle-rules">
                {/* 1. Battle Scale & Caps (first section: open by default) */}
                <AdminSection
                  id="battle-size"
                  title={t('admin.battleSection.battleSize.title')}
                  description={t('admin.battleSection.battleSize.desc')}
                  defaultOpen
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* Battle Size Override (1..ceiling) */}
                    {(() => {
                      const ceiling = sanitizeMaxUnitsPerSide(
                        adminConfig.maxUnitsPerSide
                      );
                      return (
                        <label className="space-y-1 block min-w-0">
                          <span className="text-[11px] text-slate-300 font-medium block">
                            {t('admin.battleSizeOverride')}
                          </span>
                          <span className="text-[11px] text-slate-400 leading-snug block">
                            {t('admin.battleSize.overrideDesc', {
                              max: ceiling,
                            })}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={ceiling}
                            placeholder={t('admin.battleSize.overrideDefault')}
                            data-testid="admin-battle-size-override"
                            value={adminConfig.battleSizeOverride ?? ''}
                            onChange={(e) =>
                              adminUpdateConfig({
                                battleSizeOverride:
                                  e.target.value === ''
                                    ? null
                                    : sanitizeBattleSizeOverride(
                                        Number(e.target.value),
                                        ceiling
                                      ),
                              })
                            }
                            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <div
                            data-testid="admin-battle-size-override-ex"
                            className="text-[11px] text-amber-300/90 leading-snug"
                          >
                            {adminConfig.battleSizeOverride != null
                              ? t('admin.battleSize.overrideSetEx', {
                                  x: adminConfig.battleSizeOverride,
                                })
                              : t('admin.battleSize.overrideEmptyEx', {
                                  max: ceiling,
                                })}
                          </div>
                        </label>
                      );
                    })()}
                  </div>
                  <div className="mt-3">
                    <BattleSizeAdminBlock
                      adminConfig={adminConfig}
                      adminUpdateConfig={adminUpdateConfig}
                      t={t}
                    />
                  </div>
                </AdminSection>

                <AdminSection
                  id="reinforcements"
                  title={t('admin.reinforcements.sectionTitle')}
                  description={t('admin.reinforcements.sectionDesc')}
                >
                  <ReinforcementsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    t={t}
                  />
                </AdminSection>

                <AdminSection
                  id="stun"
                  title={t('admin.stun.sectionTitle')}
                  description={t('admin.stun.sectionDesc')}
                >
                  <StunAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    t={t}
                  />
                </AdminSection>

                {/* 9. 3-Step Turn & Pre-stage */}
                <AdminSection
                  id="turn-phase"
                  title={t('admin.battleSection.turnPhase.title')}
                  description={t('admin.battleSection.turnPhase.desc')}
                >
                  {(() => {
                    const tpCfg = sanitizeTurnPhaseConfig(adminConfig.turnPhase);
                    const prestageCfg = sanitizePrestageConfig(adminConfig.prestage);
                    return (
                      <div
                        data-testid="admin-turn-phase-section"
                        className="space-y-2.5 min-w-0"
                      >
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                          {t('admin.turnPhaseTitle')}
                        </h4>
                        <div className="space-y-1 min-w-0">
                          <AdminCapacityField
                            label={t('admin.turnPhaseMaxStep2')}
                            description={t('admin.fieldDesc.turnPhaseMaxStep2')}
                            min={MIN_MAX_STEP2_PER_TURN}
                            max={MAX_MAX_STEP2_PER_TURN}
                            storedValue={tpCfg.maxStep2PerTurn}
                            usedCount={0}
                            inputTestId="admin-turn-phase-max-step2-input"
                            applyTestId="admin-turn-phase-max-step2-apply"
                            hintTestId="admin-turn-phase-max-step2-hint"
                            appliedTestId="admin-turn-phase-max-step2-applied"
                            overCapacityText=""
                            sanitize={(raw) =>
                              sanitizeTurnPhaseConfig({ maxStep2PerTurn: raw })
                                .maxStep2PerTurn
                            }
                            onApply={(maxStep2PerTurn) =>
                              adminUpdateConfig({
                                turnPhase: { maxStep2PerTurn },
                              })
                            }
                            applyLabel={t('admin.capacityApply')}
                            rangeHintText={t('admin.capacityRangeHint', {
                              min: MIN_MAX_STEP2_PER_TURN,
                              max: MAX_MAX_STEP2_PER_TURN,
                            })}
                            formatAppliedText={(n) =>
                              t('admin.capacityApplied', { n })
                            }
                          />
                          <div
                            data-testid="admin-turn-phase-max-step2-example"
                            className="text-[11px] text-amber-300/90 leading-snug"
                          >
                            {t('admin.turnPhaseMaxStep2Ex', {
                              x: tpCfg.maxStep2PerTurn,
                            })}
                          </div>
                        </div>
                        <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                          <label className="flex items-start gap-2 text-xs text-slate-200 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              data-testid="admin-prestage-enabled-toggle"
                              checked={prestageCfg.enabled}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  prestage: {
                                    ...prestageCfg,
                                    enabled: e.target.checked,
                                  },
                                })
                              }
                              className="mt-0.5 rounded border-slate-600 bg-slate-900 accent-cyan-500 shrink-0"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block">{t('admin.prestageEnabled')}</span>
                              <span className="text-[11px] text-slate-400 leading-snug block mt-0.5">
                                {t('admin.fieldDesc.prestageEnabled')}
                              </span>
                            </span>
                          </label>
                          <div className="space-y-1 min-w-0">
                            <AdminCapacityField
                              label={t('admin.prestageCountdownSec')}
                              description={t('admin.fieldDesc.prestageCountdownSec')}
                              min={MIN_PRESTAGE_COUNTDOWN_SEC}
                              max={MAX_PRESTAGE_COUNTDOWN_SEC}
                              storedValue={prestageCfg.countdownSec}
                              usedCount={0}
                              inputTestId="admin-prestage-countdown-input"
                              applyTestId="admin-prestage-countdown-apply"
                              hintTestId="admin-prestage-countdown-hint"
                              appliedTestId="admin-prestage-countdown-applied"
                              overCapacityText=""
                              sanitize={(raw) =>
                                sanitizePrestageConfig({
                                  ...prestageCfg,
                                  countdownSec: raw,
                                }).countdownSec
                              }
                              onApply={(countdownSec) =>
                                adminUpdateConfig({
                                  prestage: {
                                    ...prestageCfg,
                                    countdownSec,
                                  },
                                })
                              }
                              applyLabel={t('admin.capacityApply')}
                              rangeHintText={t('admin.capacityRangeHint', {
                                min: MIN_PRESTAGE_COUNTDOWN_SEC,
                                max: MAX_PRESTAGE_COUNTDOWN_SEC,
                              })}
                              formatAppliedText={(n) =>
                                t('admin.capacityApplied', { n })
                              }
                            />
                            <div
                              data-testid="admin-prestage-countdown-example"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.prestageCountdownEx', {
                                x: prestageCfg.countdownSec,
                              })}
                            </div>
                          </div>
                          <div className="space-y-1 min-w-0">
                            <AdminCapacityField
                              label={t('admin.prestageGroupFromSize')}
                              description={t('admin.fieldDesc.prestageGroupFromSize')}
                              min={MIN_PRESTAGE_GROUP_FROM_SIZE}
                              max={MAX_PRESTAGE_GROUP_FROM_SIZE}
                              storedValue={prestageCfg.groupFromSize}
                              usedCount={0}
                              inputTestId="admin-prestage-group-from-size-input"
                              applyTestId="admin-prestage-group-from-size-apply"
                              hintTestId="admin-prestage-group-from-size-hint"
                              appliedTestId="admin-prestage-group-from-size-applied"
                              overCapacityText=""
                              sanitize={(raw) =>
                                sanitizePrestageConfig({
                                  ...prestageCfg,
                                  groupFromSize: raw,
                                }).groupFromSize
                              }
                              onApply={(groupFromSize) =>
                                adminUpdateConfig({
                                  prestage: {
                                    ...prestageCfg,
                                    groupFromSize,
                                  },
                                })
                              }
                              applyLabel={t('admin.capacityApply')}
                              rangeHintText={t('admin.capacityRangeHint', {
                                min: MIN_PRESTAGE_GROUP_FROM_SIZE,
                                max: MAX_PRESTAGE_GROUP_FROM_SIZE,
                              })}
                              formatAppliedText={(n) =>
                                t('admin.capacityApplied', { n })
                              }
                            />
                            <div
                              data-testid="admin-prestage-group-from-size-example"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.prestageGroupFromSizeEx', {
                                x: prestageCfg.groupFromSize,
                              })}
                            </div>
                          </div>
                          <div
                            data-testid="admin-prestage-intel-moved-note"
                            className="sm:col-span-2 text-[11px] text-slate-400 italic leading-snug break-words"
                          >
                            {t('admin.prestageIntelMovedNote')}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 3. Enrage (>8 fields) */}
                <AdminSection
                  id="enrage"
                  title={t('admin.battleSection.enrage.title')}
                  description={t('admin.battleSection.enrage.desc')}
                >
                  <EnrageAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>

                {/* 5. Enemy Level (>8 fields) */}
                <AdminSection
                  id="enemy-level"
                  title={t('admin.battleSection.enemyLevel.title')}
                  description={t('admin.battleSection.enemyLevel.desc')}
                >
                  <div className="space-y-3 min-w-0">
                    {/* Enemy Level Offset */}
                    <label className="space-y-1 block min-w-0">
                      <span className="text-[11px] text-slate-300 font-medium block">
                        {t('admin.battleLevelOffset')}
                      </span>
                      <span className="text-[11px] text-slate-400 leading-snug block">
                        {t('admin.fieldDesc.battleLevelOffset')}
                      </span>
                      <input
                        type="number"
                        min={-10}
                        max={30}
                        placeholder={t('admin.battleLevelOffsetDefault')}
                        value={adminConfig.battleLevelOffsetOverride ?? ''}
                        onChange={(e) =>
                          adminUpdateConfig({
                            battleLevelOffsetOverride:
                              e.target.value === ''
                                ? null
                                : Math.floor(Number(e.target.value) || 0),
                          })
                        }
                        className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                      />
                      <div
                        data-testid="admin-battle-level-offset-ex"
                        className="text-[11px] text-amber-300/90 leading-snug"
                      >
                        {adminConfig.battleLevelOffsetOverride == null
                          ? t('admin.battleLevelOffsetEmptyEx')
                          : t('admin.battleLevelOffsetSetEx', {
                              off:
                                adminConfig.battleLevelOffsetOverride >= 0
                                  ? `+${adminConfig.battleLevelOffsetOverride}`
                                  : String(adminConfig.battleLevelOffsetOverride),
                              lv: Math.max(
                                1,
                                20 + adminConfig.battleLevelOffsetOverride
                              ),
                            })}
                      </div>
                    </label>
                    <EnemyLevelAdminBlock />
                  </div>
                </AdminSection>
                </AdminGroup>

                <AdminGroup id="battle-resources">
                {/* 8. SP Economy (>8 fields) */}
                <AdminSection
                  id="sp-economy"
                  title={t('admin.battleSection.spEconomy.title')}
                  description={t('admin.battleSection.spEconomy.desc')}
                >
                  {(() => {
                    const spCfg = sanitizeSpEconomyConfig(adminConfig.spEconomy);
                    const updateSp = (patch: {
                      regenPerSpirit?: number;
                      costLevelPct?: number;
                      spCostMult?: number;
                      classFactor?: Partial<typeof spCfg.classFactor>;
                    }) => {
                      adminUpdateConfig({
                        spEconomy: sanitizeSpEconomyConfig({
                          ...spCfg,
                          ...patch,
                          classFactor: {
                            ...spCfg.classFactor,
                            ...(patch.classFactor ?? {}),
                          },
                        }),
                      });
                    };
                    return (
                      <div
                        data-testid="admin-sp-economy-section"
                        className="space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-amber-300">
                            {t('admin.spEconomyTitle')}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {t('admin.spEconomyNextBattleHint')}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.spEconomyRegenPerSpirit')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-sp-regen-per-spirit"
                              min={0}
                              max={2}
                              step={0.05}
                              value={spCfg.regenPerSpirit}
                              onChange={(e) =>
                                updateSp({ regenPerSpirit: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-sp-economy-regenPerSpirit"
                              text={t('admin.hint.sp-economy.regenPerSpirit')}
                            />
                            <div
                              data-testid="admin-sp-regen-per-spirit-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.spEconomy.regenPerSpiritEx', {
                                x: Number(spCfg.regenPerSpirit.toFixed(2)),
                                gain: Number((50 * spCfg.regenPerSpirit).toFixed(2)),
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.spEconomyCostLevelPct')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-sp-cost-level-pct"
                              min={0}
                              max={0.1}
                              step={0.005}
                              value={spCfg.costLevelPct}
                              onChange={(e) =>
                                updateSp({ costLevelPct: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-sp-economy-costLevelPct"
                              text={t('admin.hint.sp-economy.costLevelPct')}
                            />
                            <div
                              data-testid="admin-sp-cost-level-pct-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.spEconomy.costLevelPctEx', {
                                add: Number((20 * spCfg.costLevelPct * 20).toFixed(2)),
                              })}
                            </div>
                          </label>

                          {(() => {
                            const lvFactorNum = Number(
                              (1 + spCfg.costLevelPct * 9).toFixed(2)
                            );
                            const exCost = Math.max(
                              1,
                              Math.round(
                                40 *
                                  (1 + spCfg.costLevelPct * 9) *
                                  spCfg.spCostMult
                              )
                            );
                            const exPct = Math.round((exCost / 580) * 100);
                            const multText =
                              lang === 'vi'
                                ? String(spCfg.spCostMult).replace('.', ',')
                                : String(spCfg.spCostMult);
                            const lvFactorText =
                              lang === 'vi'
                                ? String(lvFactorNum).replace('.', ',')
                                : String(lvFactorNum);
                            return (
                              <label className="space-y-1 block">
                                <span className="text-[11px] text-slate-400 block">
                                  {t('admin.spEconomySpCostMult')}
                                </span>
                                <input
                                  type="number"
                                  data-testid="admin-sp-cost-mult"
                                  min={0.1}
                                  max={999999999}
                                  step={0.1}
                                  value={spCfg.spCostMult}
                                  onChange={(e) =>
                                    updateSp({ spCostMult: Number(e.target.value) })
                                  }
                                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                />
                                <AdminFieldHint
                                  testId="admin-hint-sp-economy-spCostMult"
                                  text={t('admin.hint.sp-economy.spCostMult')}
                                />
                                <div
                                  data-testid="admin-sp-cost-mult-ex"
                                  className="text-[11px] text-amber-300/90 leading-snug"
                                >
                                  {t('admin.spEconomy.spCostMultEx', {
                                    mult: multText,
                                    lvFactor: lvFactorText,
                                    cost: exCost,
                                    pct: exPct,
                                  })}
                                </div>
                              </label>
                            );
                          })()}

                          {MECH_CLASS_LIST.map((cls) => (
                            <label key={cls.id} className="space-y-1 block">
                              <span className="text-[11px] text-slate-400 block">
                                {t('admin.spEconomyClassFactor', {
                                  cls: getClassName(lang, cls.id),
                                })}
                              </span>
                              <input
                                type="number"
                                data-testid={`admin-sp-factor-${cls.id}`}
                                min={0.1}
                                max={3}
                                step={0.1}
                                value={spCfg.classFactor[cls.id]}
                                onChange={(e) =>
                                  updateSp({
                                    classFactor: {
                                      [cls.id]: Number(e.target.value),
                                    },
                                  })
                                }
                                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                              />
                              <div
                                data-testid={`admin-sp-factor-${cls.id}-ex`}
                                className="text-[11px] text-amber-300/90 leading-snug"
                              >
                                {t('admin.spEconomy.classFactorEx', {
                                  cost: Number((20 * spCfg.classFactor[cls.id]).toFixed(2)),
                                })}
                              </div>
                            </label>
                          ))}
                        </div>
                        <AdminFieldHint
                          testId="admin-hint-sp-economy-classFactor"
                          text={t('admin.hint.sp-economy.classFactor')}
                        />

                        {(() => {
                          const fluxCfg = sanitizeFluxTransferConfig(adminConfig.fluxTransfer);
                          const updateFluxRow = (
                            idx: number,
                            patch: Partial<(typeof fluxCfg.levels)[number]>
                          ) => {
                            const nextLevels = fluxCfg.levels.map((row, i) =>
                              i === idx ? { ...row, ...patch } : row
                            );
                            adminUpdateConfig({
                              fluxTransfer: sanitizeFluxTransferConfig({
                                ...fluxCfg,
                                levels: nextLevels,
                              }),
                            });
                          };
                          const updateFluxField = (
                            patch: Partial<
                              Pick<
                                typeof fluxCfg,
                                'minPerLevel' | 'allySpBelowPct' | 'keepSelfPct'
                              >
                            >
                          ) => {
                            adminUpdateConfig({
                              fluxTransfer: sanitizeFluxTransferConfig({
                                ...fluxCfg,
                                ...patch,
                              }),
                            });
                          };
                          return (
                            <div
                              data-testid="admin-flux-transfer-rows"
                              className="pt-2.5 border-t border-slate-800/80 space-y-2"
                            >
                              <div className="text-[11px] font-semibold text-sky-300">
                                {t('admin.fluxTransferTitle')}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <label className="space-y-1 text-[10px] text-slate-300">
                                  <span className="block truncate">
                                    {t('admin.fluxTransferMinPerLevel')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid="admin-flux-min-per-level"
                                    min={0}
                                    max={200}
                                    step={1}
                                    value={fluxCfg.minPerLevel}
                                    onChange={(e) =>
                                      updateFluxField({
                                        minPerLevel: Number(e.target.value),
                                      })
                                    }
                                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <AdminFieldHint
                                    testId="admin-hint-sp-economy-fluxMinPerLevel"
                                    text={t('admin.hint.sp-economy.fluxMinPerLevel')}
                                  />
                                  <div
                                    data-testid="admin-flux-min-per-level-ex"
                                    className="text-[11px] text-amber-300/90 leading-snug"
                                  >
                                    {t('admin.spEconomy.fluxMinPerLevelEx', {
                                      x: fluxCfg.minPerLevel,
                                      total: Number((3 * fluxCfg.minPerLevel).toFixed(2)),
                                    })}
                                  </div>
                                </label>
                                <label className="space-y-1 text-[10px] text-slate-300">
                                  <span className="block truncate">
                                    {t('admin.fluxTransferAllyBelowPct')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid="admin-flux-ally-below-pct"
                                    min={0}
                                    max={100}
                                    step={1}
                                    value={fluxCfg.allySpBelowPct}
                                    onChange={(e) =>
                                      updateFluxField({
                                        allySpBelowPct: Number(e.target.value),
                                      })
                                    }
                                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <AdminFieldHint
                                    testId="admin-hint-sp-economy-fluxAllyBelowPct"
                                    text={t('admin.hint.sp-economy.fluxAllyBelowPct')}
                                  />
                                  <div
                                    data-testid="admin-flux-ally-below-pct-ex"
                                    className="text-[11px] text-amber-300/90 leading-snug"
                                  >
                                    {t('admin.spEconomy.fluxAllyBelowPctEx', {
                                      x: fluxCfg.allySpBelowPct,
                                    })}
                                  </div>
                                </label>
                                <label className="space-y-1 text-[10px] text-slate-300">
                                  <span className="block truncate">
                                    {t('admin.fluxTransferKeepSelfPct')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid="admin-flux-keep-self-pct"
                                    min={0}
                                    max={100}
                                    step={1}
                                    value={fluxCfg.keepSelfPct}
                                    onChange={(e) =>
                                      updateFluxField({
                                        keepSelfPct: Number(e.target.value),
                                      })
                                    }
                                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <AdminFieldHint
                                    testId="admin-hint-sp-economy-fluxKeepSelfPct"
                                    text={t('admin.hint.sp-economy.fluxKeepSelfPct')}
                                  />
                                  <div
                                    data-testid="admin-flux-keep-self-pct-ex"
                                    className="text-[11px] text-amber-300/90 leading-snug"
                                  >
                                    {t('admin.spEconomy.fluxKeepSelfPctEx', {
                                      x: fluxCfg.keepSelfPct,
                                    })}
                                  </div>
                                </label>
                              </div>
                              <AdminFieldHint
                                testId="admin-hint-sp-economy-fluxTable"
                                text={t('admin.hint.sp-economy.fluxTable')}
                              />
                              <div className="grid grid-cols-4 gap-2 text-[10px] text-slate-400 px-1">
                                <span>{t('admin.fluxTransferColLevel')}</span>
                                <span>{t('admin.fluxTransferColTargets')}</span>
                                <span>{t('admin.fluxTransferColPct')}</span>
                                <span>{t('admin.fluxTransferColFee')}</span>
                              </div>
                              <div className="space-y-1.5">
                                {fluxCfg.levels.map((row, idx) => (
                                  <div
                                    key={idx}
                                    className="grid grid-cols-4 gap-2 items-center"
                                  >
                                    <span className="text-xs font-mono-nums text-slate-300 px-1">
                                      L{idx + 1}
                                    </span>
                                    <input
                                      type="number"
                                      data-testid={`admin-flux-lv-${idx + 1}-targets`}
                                      min={1}
                                      max={10}
                                      step={1}
                                      value={row.targets}
                                      onChange={(e) =>
                                        updateFluxRow(idx, {
                                          targets: Number(e.target.value),
                                        })
                                      }
                                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                    />
                                    <input
                                      type="number"
                                      data-testid={`admin-flux-lv-${idx + 1}-pct`}
                                      min={0}
                                      max={100}
                                      step={0.5}
                                      value={row.pct}
                                      onChange={(e) =>
                                        updateFluxRow(idx, {
                                          pct: Number(e.target.value),
                                        })
                                      }
                                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                    />
                                    <input
                                      type="number"
                                      data-testid={`admin-flux-lv-${idx + 1}-fee`}
                                      min={0}
                                      max={100}
                                      step={0.5}
                                      value={row.fee}
                                      onChange={(e) =>
                                        updateFluxRow(idx, {
                                          fee: Number(e.target.value),
                                        })
                                      }
                                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                    />
                                    <div
                                      data-testid={`admin-flux-lv-${idx + 1}-ex`}
                                      className="col-span-4 text-[11px] text-amber-300/90 leading-snug px-1"
                                    >
                                      {t('admin.spEconomy.fluxRowEx', {
                                        lv: idx + 1,
                                        pct: row.pct,
                                        targets: row.targets,
                                        fee: row.fee,
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        {(() => {
                          const stealthCfg = sanitizeStealthConfig(adminConfig.stealth);
                          const updateStealth = (patch: Partial<typeof stealthCfg>) =>
                            adminUpdateConfig({
                              stealth: sanitizeStealthConfig({
                                ...stealthCfg,
                                ...patch,
                              }),
                            });
                          return (
                            <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <label className="space-y-1 block">
                                <span className="text-[11px] text-slate-400 block">
                                  {t('admin.stealthLidarDetectMin')}
                                </span>
                                <input
                                  type="number"
                                  data-testid="admin-stealth-lidar-min"
                                  min={1}
                                  max={10}
                                  step={1}
                                  value={stealthCfg.lidarDetectMin}
                                  onChange={(e) =>
                                    updateStealth({
                                      lidarDetectMin: Number(e.target.value),
                                    })
                                  }
                                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                />
                                <AdminFieldHint
                                  testId="admin-hint-sp-economy-lidarDetectMin"
                                  text={t('admin.hint.sp-economy.lidarDetectMin')}
                                />
                                <div
                                  data-testid="admin-stealth-lidar-min-ex"
                                  className="text-[11px] text-amber-300/90 leading-snug"
                                >
                                  {t('admin.spEconomy.lidarMinEx', {
                                    x: stealthCfg.lidarDetectMin,
                                  })}
                                </div>
                              </label>
                              <label className="space-y-1 block">
                                <span className="text-[11px] text-slate-400 block">
                                  {t('admin.stealthLidarDetectMax')}
                                </span>
                                <input
                                  type="number"
                                  data-testid="admin-stealth-lidar-max"
                                  min={1}
                                  max={10}
                                  step={1}
                                  value={stealthCfg.lidarDetectMax}
                                  onChange={(e) =>
                                    updateStealth({
                                      lidarDetectMax: Number(e.target.value),
                                    })
                                  }
                                  className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                />
                                <AdminFieldHint
                                  testId="admin-hint-sp-economy-lidarDetectMax"
                                  text={t('admin.hint.sp-economy.lidarDetectMax')}
                                />
                                <div
                                  data-testid="admin-stealth-lidar-max-ex"
                                  className="text-[11px] text-amber-300/90 leading-snug"
                                >
                                  {t('admin.spEconomy.lidarMaxEx', {
                                    x: stealthCfg.lidarDetectMax,
                                  })}
                                </div>
                              </label>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 6. Shield Regen (>8 fields) */}
                <AdminSection
                  id="shield-regen"
                  title={t('admin.battleSection.shieldRegen.title')}
                  description={t('admin.battleSection.shieldRegen.desc')}
                >
                  {(() => {
                    const srCfg = sanitizeShieldRegenConfig(adminConfig.shieldRegen);
                    const preview = computeShieldRegenPreview(srCfg);
                    const reachText =
                      preview.hitsToFloor !== null
                        ? lang === 'vi'
                          ? `đạt sau ${preview.hitsToFloor} lần`
                          : `after ${preview.hitsToFloor} hits`
                        : lang === 'vi'
                        ? 'không bao giờ'
                        : 'never';
                    const updateSr = (patch: Partial<typeof srCfg>) => {
                      adminUpdateConfig({
                        shieldRegen: sanitizeShieldRegenConfig({
                          ...srCfg,
                          ...patch,
                        }),
                      });
                    };
                    return (
                      <div
                        data-testid="admin-shield-regen-section"
                        className="space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-sky-300">
                            {t('admin.shieldRegenTitle')}
                          </span>
                          <span
                            data-testid="admin-shield-regen-example"
                            className="text-[11px] font-mono-nums text-sky-200/90"
                          >
                            {t('admin.shieldRegenExample', {
                              pct: preview.pct,
                              m1: preview.m1,
                              m3: preview.m3,
                              m5: preview.m5,
                              m10: preview.m10,
                              floor: preview.floor,
                              reachText,
                            })}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="space-y-1">
                            <label className="flex items-center gap-2 h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs cursor-pointer">
                              <input
                                type="checkbox"
                                checked={srCfg.enabled}
                                onChange={(e) =>
                                  updateSr({ enabled: e.target.checked })
                                }
                                className="accent-sky-400"
                              />
                              <span className="text-slate-200">
                                {t('admin.shieldRegenEnabled')}
                              </span>
                            </label>
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-enabled"
                              text={t('admin.hint.shield-regen.enabled')}
                            />
                          </div>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldRegenBasePct')}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={50}
                              step={0.5}
                              value={srCfg.basePct}
                              onChange={(e) =>
                                updateSr({ basePct: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldRegenPerPointPct')}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={50}
                              step={0.01}
                              value={srCfg.perPointPct}
                              onChange={(e) =>
                                updateSr({ perPointPct: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldRegenCapPct')}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={50}
                              step={0.5}
                              value={srCfg.capPct}
                              onChange={(e) =>
                                updateSr({ capPct: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                          </label>

                          <div className="col-span-full">
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-baseFormula"
                              text={t('admin.hint.shield-regen.baseFormula')}
                            />
                          </div>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldRegenNotHitMult')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-shield-regen-not-hit-mult"
                              min={0}
                              max={200}
                              step={5}
                              value={srCfg.notHitMult}
                              onChange={(e) =>
                                updateSr({ notHitMult: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-notHitMult"
                              text={t('admin.hint.shield-regen.notHitMult')}
                            />
                            <div
                              data-testid="admin-shield-regen-not-hit-mult-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.shieldRegen.notHitMultEx', {
                                x: srCfg.notHitMult,
                                res: Number(((10 * srCfg.notHitMult) / 100).toFixed(2)),
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldRegenHitPenaltyPct')}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={5}
                              value={srCfg.hitPenaltyPct}
                              onChange={(e) =>
                                updateSr({ hitPenaltyPct: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldRegenMinHitMultPct')}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={5}
                              value={srCfg.minHitMultPct}
                              onChange={(e) =>
                                updateSr({ minHitMultPct: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldRegenRestartTurns')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-shield-regen-restart-turns"
                              min={1}
                              max={3}
                              step={1}
                              value={srCfg.restartTurns}
                              onChange={(e) =>
                                updateSr({ restartTurns: Number(e.target.value) })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-restartTurns"
                              text={t('admin.hint.shield-regen.restartTurns')}
                            />
                            <div
                              data-testid="admin-shield-regen-restart-turns-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.shieldRegen.restartTurnsEx', {
                                x: srCfg.restartTurns,
                              })}
                            </div>
                          </label>

                          <div className="col-span-full">
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-hitPenalty"
                              text={t('admin.hint.shield-regen.hitPenalty')}
                            />
                          </div>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.aegisSunderShieldMult')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-aegis-sunder-shield-mult"
                              min={1}
                              max={4}
                              step={0.1}
                              value={
                                adminConfig.shieldDamageOverrides?.sge_aegis_sunder ??
                                1.5
                              }
                              onChange={(e) =>
                                adminUpdateConfig({
                                  shieldDamageOverrides:
                                    sanitizeShieldDamageOverrides({
                                      ...(adminConfig.shieldDamageOverrides ?? {}),
                                      sge_aegis_sunder: Number(e.target.value),
                                    }),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-aegisSunder"
                              text={t('admin.hint.shield-regen.aegisSunder')}
                            />
                            <div
                              data-testid="admin-aegis-sunder-shield-mult-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.shieldRegen.aegisSunderEx', {
                                dmg: Math.round(
                                  1000 *
                                    (adminConfig.shieldDamageOverrides
                                      ?.sge_aegis_sunder ?? 1.5)
                                ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldCrackedMult')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-shield-cracked-mult"
                              min={1}
                              max={2}
                              step={0.1}
                              value={sanitizeShieldCrackedMult(
                                adminConfig.shieldCrackedMult
                              )}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  shieldCrackedMult: sanitizeShieldCrackedMult(
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-shieldCrackedMult"
                              text={t('admin.hint.shield-regen.shieldCrackedMult')}
                            />
                            <div
                              data-testid="admin-shield-cracked-mult-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.shieldRegen.crackedMultEx', {
                                dmg: Math.round(
                                  1000 *
                                    sanitizeShieldCrackedMult(
                                      adminConfig.shieldCrackedMult
                                    )
                                ).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.shieldCrackedTurns')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-shield-cracked-turns"
                              min={1}
                              max={5}
                              step={1}
                              value={sanitizeShieldCrackedTurns(
                                adminConfig.shieldCrackedTurns
                              )}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  shieldCrackedTurns: sanitizeShieldCrackedTurns(
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-shield-regen-shieldCrackedTurns"
                              text={t('admin.hint.shield-regen.shieldCrackedTurns')}
                            />
                            <div
                              data-testid="admin-shield-cracked-turns-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.shieldRegen.crackedTurnsEx', {
                                x: sanitizeShieldCrackedTurns(
                                  adminConfig.shieldCrackedTurns
                                ),
                              })}
                            </div>
                          </label>
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 11. Supply Economy (>8 fields) */}
                <AdminSection
                  id="supply-economy"
                  title={t('admin.battleSection.supplyEconomy.title')}
                  description={t('admin.battleSection.supplyEconomy.desc')}
                >
                  <SupplyEconomyAdminBlock />
                </AdminSection>
                </AdminGroup>

                <AdminGroup id="battle-rewards">
                {/* 3b. Battle Rewards (National Support + Defeat/Retreat Caps) */}
                <AdminSection
                  id="battle-rewards"
                  title={t('admin.battleSection.battleRewards.title')}
                  description={t('admin.battleSection.battleRewards.desc')}
                >
                  <BattleRewardsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>

                {/* 3c. Defeat & Retreat Penalties + Repair Fees */}
                <AdminSection
                  id="battle-penalty"
                  title={t('admin.battleSection.battlePenalty.title')}
                  description={t('admin.battleSection.battlePenalty.desc')}
                >
                  <BattlePenaltyAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>

                {/* 12. Reward Multiplier */}
                <AdminSection
                  id="reward-mult"
                  title={t('admin.battleSection.rewardMult.title')}
                  description={t('admin.battleSection.rewardMult.desc')}
                >
                  <div className="space-y-2 min-w-0">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">
                        {t('admin.rewardMult')}: {adminConfig.rewardMultiplier}x
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        {t('admin.fieldDesc.rewardMultiplier')}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[1, 2, 5, 10].map((mult) => (
                        <button
                          key={mult}
                          type="button"
                          onClick={() =>
                            adminUpdateConfig({ rewardMultiplier: mult })
                          }
                          className={`h-8 px-3 rounded border text-xs font-mono-nums font-bold cursor-pointer ${
                            adminConfig.rewardMultiplier === mult
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {mult}x
                        </button>
                      ))}
                    </div>
                    <div
                      data-testid="admin-reward-mult-ex"
                      className="text-[11px] text-amber-300/90 leading-snug font-mono-nums"
                    >
                      {t('admin.rewardMultEx', {
                        cr: (1000 * adminConfig.rewardMultiplier).toLocaleString(
                          'vi-VN'
                        ),
                      })}
                    </div>
                  </div>
                </AdminSection>

                {/* 11b. Random Supply Rewards */}
                <AdminSection
                  id="supply-rewards"
                  title={t('admin.battleSection.supplyRewards.title')}
                  description={t('admin.battleSection.supplyRewards.desc')}
                >
                  <SupplyRewardsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                  />
                </AdminSection>

                {/* 11c. Mystery Boxes */}
                <AdminSection
                  id="mysteryBoxes"
                  title={t('admin.mysteryBox.title')}
                  description={t('admin.mysteryBox.desc')}
                >
                  <MysteryBoxAdminBlock onFlash={flash} />
                </AdminSection>
                </AdminGroup>

                <AdminGroup id="battle-npc">
                {/* 7. NPC Supply (>8 fields) */}
                <AdminSection
                  id="npc-supply"
                  title={t('admin.battleSection.npcSupply.title')}
                  description={t('admin.battleSection.npcSupply.desc')}
                >
                  <NpcSupplyAdminBlock flash={flash} />
                </AdminSection>

                {/* 7b. NPC Buff Cards */}
                <AdminSection
                  id="npc-buff-cards"
                  title={t('admin.battleSection.npcBuffCards.title')}
                  description={t('admin.battleSection.npcBuffCards.desc')}
                >
                  <NpcBuffCardsAdminBlock />
                </AdminSection>

                {/* 7c. Voice Lines */}
                <AdminSection
                  id="voice-lines"
                  title={t('admin.battleSection.voice.title')}
                  description={t('admin.battleSection.voice.desc')}
                >
                  <VoiceAdminBlock />
                </AdminSection>
                </AdminGroup>
              </div>
          )}

          {/* 5B. DISPLAY & EFFECTS TAB */}
          {shownTab === 'display' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                {/* 14d. Ship Frame Combat Effects */}
                <AdminSection
                  id="frame-fx"
                  title={t('admin.battleSection.frameFx.title')}
                  description={t('admin.battleSection.frameFx.desc')}
                >
                  <FrameFxAdminBlock />
                </AdminSection>

                {/* 14e. Battle Status Strip (BATTLE-STATUS) */}
                <AdminSection
                  id="battle-status-strip"
                  title={t('admin.battleStatusStrip.sectionTitle')}
                  description={t('admin.battleStatusStrip.sectionDesc')}
                >
                  {(() => {
                    const stripCfg = sanitizeBattleStatusStripConfig(
                      adminConfig.battleStatusStrip
                    );
                    return (
                      <div
                        data-testid="admin-battle-status-strip-block"
                        className="space-y-2 min-w-0"
                      >
                        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-200">
                              {t('admin.battleStatusStrip.enabledLabel')}
                            </div>
                            <div className="text-[11px] text-slate-400 leading-snug">
                              {t('admin.battleStatusStrip.enabledDesc')}
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            data-testid="admin-battle-status-strip-enabled"
                            checked={stripCfg.enabled}
                            onChange={(e) =>
                              adminUpdateConfig({
                                battleStatusStrip: {
                                  enabled: e.target.checked,
                                },
                              })
                            }
                            className="mt-0.5 h-4 w-4 accent-amber-400 shrink-0 cursor-pointer"
                          />
                        </label>
                        <div
                          data-testid="admin-battle-status-strip-example"
                          className="text-[11px] text-slate-400 px-1 break-words"
                        >
                          {stripCfg.enabled
                            ? t('admin.battleStatusStrip.exampleOn')
                            : t('admin.battleStatusStrip.exampleOff')}
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 14. Card & Radar Floating Popups (>8 fields) */}
                <AdminSection
                  id="card-popup"
                  title={t('admin.battleSection.cardPopup.title')}
                  description={t('admin.battleSection.cardPopup.desc')}
                >
                  {(() => {
                    const cardPopupCfg = resolveCardPopupConfig(adminConfig);
                    return (
                      <div
                        data-testid="admin-card-popup-section"
                        className="space-y-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                            {t('admin.cardPopupTitle')}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {t('admin.cardPopupSubtitle')}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.cardPopupStaggerMs')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-card-popup-stagger"
                              min={0}
                              value={cardPopupCfg.staggerMs}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  cardPopupStaggerMs: sanitizeCardPopupStaggerMs(
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-card-popup-staggerMs"
                              text={t('admin.hint.card-popup.staggerMs')}
                            />
                            <div
                              data-testid="admin-card-popup-stagger-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.cardPopup.staggerMsEx', {
                                x: cardPopupCfg.staggerMs,
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.cardPopupFlightMs')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-card-popup-flight"
                              min={1}
                              value={cardPopupCfg.flightMs}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  cardPopupFlightMs: sanitizeCardPopupFlightMs(
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-card-popup-flightMs"
                              text={t('admin.hint.card-popup.flightMs')}
                            />
                            <div
                              data-testid="admin-card-popup-flight-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.cardPopup.flightMsEx', {
                                x: cardPopupCfg.flightMs,
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.cardPopupMaxConcurrent')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-card-popup-max"
                              min={1}
                              value={cardPopupCfg.maxConcurrent}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  cardPopupMaxConcurrent: sanitizeCardPopupMaxConcurrent(
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-card-popup-maxConcurrent"
                              text={t('admin.hint.card-popup.maxConcurrent')}
                            />
                            <div
                              data-testid="admin-card-popup-max-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.cardPopup.maxConcurrentEx', {
                                x: cardPopupCfg.maxConcurrent,
                              })}
                            </div>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <CardPopupZoneDraftInput
                              label={t('admin.cardPopupZoneWidthPct')}
                              value={cardPopupCfg.zoneWidthPct}
                              testId="admin-card-popup-zone-width"
                              sanitize={sanitizeCardPopupZoneWidthPct}
                              onCommit={(zoneWidthPct) =>
                                adminUpdateConfig({ cardPopupZoneWidthPct: zoneWidthPct })
                              }
                            />
                            <AdminFieldHint
                              testId="admin-hint-card-popup-zoneWidthPct"
                              text={t('admin.hint.card-popup.zoneWidthPct')}
                            />
                            <div
                              data-testid="admin-card-popup-zone-width-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.cardPopup.zoneWidthEx', {
                                px: Math.round(2 * cardPopupCfg.zoneWidthPct),
                              })}
                            </div>
                          </div>
                          <div className="space-y-1">
                            <CardPopupZoneDraftInput
                              label={t('admin.cardPopupZoneHeightPct')}
                              value={cardPopupCfg.zoneHeightPct}
                              testId="admin-card-popup-zone-height"
                              sanitize={sanitizeCardPopupZoneHeightPct}
                              onCommit={(zoneHeightPct) =>
                                adminUpdateConfig({ cardPopupZoneHeightPct: zoneHeightPct })
                              }
                            />
                            <AdminFieldHint
                              testId="admin-hint-card-popup-zoneHeightPct"
                              text={t('admin.hint.card-popup.zoneHeightPct')}
                            />
                            <div
                              data-testid="admin-card-popup-zone-height-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.cardPopup.zoneHeightEx', {
                                px: Math.round(cardPopupCfg.zoneHeightPct),
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.cardPopupStartScalePct')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-card-popup-start-scale"
                              min={CARD_POPUP_START_SCALE_MIN_PCT}
                              max={CARD_POPUP_START_SCALE_MAX_PCT}
                              value={cardPopupCfg.startScalePct}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  cardPopupStartScalePct: sanitizeCardPopupStartScalePct(
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-card-popup-startScalePct"
                              text={t('admin.hint.card-popup.startScalePct')}
                            />
                            <p
                              data-testid="admin-card-popup-start-scale-example"
                              className="text-[11px] font-mono-nums text-sky-300/90"
                            >
                              {t('admin.cardPopupScaleExample', {
                                base: 15,
                                scaled: Math.round((15 * cardPopupCfg.startScalePct) / 100),
                                smallBase: 12,
                                smallScaled: Math.round((12 * cardPopupCfg.startScalePct) / 100),
                              })}
                            </p>
                          </label>

                          <label className="space-y-1 block">
                            <span className="text-[11px] text-slate-400 block">
                              {t('admin.cardPopupEndScalePct')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-card-popup-end-scale"
                              min={CARD_POPUP_END_SCALE_MIN_PCT}
                              max={CARD_POPUP_END_SCALE_MAX_PCT}
                              value={cardPopupCfg.endScalePct}
                              onChange={(e) =>
                                adminUpdateConfig({
                                  cardPopupEndScalePct: sanitizeCardPopupEndScalePct(
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-card-popup-endScalePct"
                              text={t('admin.hint.card-popup.endScalePct')}
                            />
                            <p
                              data-testid="admin-card-popup-end-scale-example"
                              className="text-[11px] font-mono-nums text-sky-300/90"
                            >
                              {t('admin.cardPopupScaleExample', {
                                base: 15,
                                scaled: Math.round((15 * cardPopupCfg.endScalePct) / 100),
                                smallBase: 12,
                                smallScaled: Math.round((12 * cardPopupCfg.endScalePct) / 100),
                              })}
                            </p>
                          </label>
                        </div>

                        <div className="pt-2.5 border-t border-slate-800/80 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                data-testid="admin-card-popup-lanes-enabled"
                                checked={cardPopupCfg.lanesEnabled}
                                onChange={(e) =>
                                  adminUpdateConfig({
                                    cardPopupLanesEnabled: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 accent-sky-400"
                              />
                              <span className="text-xs font-semibold text-slate-200">
                                {t('admin.cardPopupLanesEnabled')}
                              </span>
                            </label>
                            <button
                              type="button"
                              data-testid="admin-card-popup-reset-defaults"
                              onClick={() =>
                                adminUpdateConfig({
                                  cardPopupLanesEnabled:
                                    DEFAULT_CARD_POPUP_LANES_ENABLED,
                                  cardPopupLaneMap: {
                                    ...DEFAULT_CARD_POPUP_LANE_MAP,
                                  },
                                  cardPopupFontMinPx:
                                    DEFAULT_CARD_POPUP_FONT_MIN_PX,
                                  cardPopupFontNormalPx:
                                    DEFAULT_CARD_POPUP_FONT_NORMAL_PX,
                                  cardPopupFontMaxPx:
                                    DEFAULT_CARD_POPUP_FONT_MAX_PX,
                                })
                              }
                              className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-medium text-slate-200 transition-colors"
                            >
                              {t('admin.cardPopupResetDefaults')}
                            </button>
                          </div>
                          <AdminFieldHint
                            testId="admin-hint-card-popup-lanesEnabled"
                            text={t('admin.hint.card-popup.lanesEnabled')}
                          />
                          <p className="text-[11px] font-mono-nums text-sky-300/90">
                            {t('admin.cardPopupLanesExample', {
                              hpLoss: t(
                                `admin.cardPopupSlot.${cardPopupCfg.laneMap.hpLoss}` as const
                              ),
                              buff: t(
                                `admin.cardPopupSlot.${cardPopupCfg.laneMap.buff}` as const
                              ),
                            })}
                          </p>

                          <div
                            data-testid="admin-card-popup-flight-dir"
                            className={`rounded border border-slate-800 bg-slate-900/50 p-2.5 space-y-1.5 min-w-0 ${
                              !cardPopupCfg.lanesEnabled ? 'opacity-50' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                              <span className="text-[11px] font-semibold text-slate-200">
                                {t('admin.cardPopupFlightDirLabel')}
                              </span>
                              {!cardPopupCfg.lanesEnabled && (
                                <span
                                  data-testid="admin-card-popup-flight-dir-disabled-note"
                                  className="text-[11px] text-amber-300/90 break-words"
                                >
                                  {t('admin.cardPopupFlightDirDisabledNote')}
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                              <button
                                type="button"
                                data-testid="admin-card-popup-flight-dir-out"
                                aria-pressed={cardPopupCfg.flightDir === 'out'}
                                disabled={!cardPopupCfg.lanesEnabled}
                                onClick={() =>
                                  adminUpdateConfig({ cardPopupFlightDir: 'out' })
                                }
                                className={`min-w-0 text-left rounded border px-2.5 py-2 transition-colors ${
                                  cardPopupCfg.flightDir === 'out'
                                    ? 'border-sky-400 bg-sky-500/15 text-sky-100'
                                    : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800/70'
                                }`}
                              >
                                <div className="text-xs font-semibold break-words">
                                  {t('admin.cardPopupFlightDirOut')}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug break-words">
                                  {t('admin.cardPopupFlightDirOutHint')}
                                </div>
                              </button>

                              <button
                                type="button"
                                data-testid="admin-card-popup-flight-dir-in"
                                aria-pressed={cardPopupCfg.flightDir === 'in'}
                                disabled={!cardPopupCfg.lanesEnabled}
                                onClick={() =>
                                  adminUpdateConfig({ cardPopupFlightDir: 'in' })
                                }
                                className={`min-w-0 text-left rounded border px-2.5 py-2 transition-colors ${
                                  cardPopupCfg.flightDir === 'in'
                                    ? 'border-sky-400 bg-sky-500/15 text-sky-100'
                                    : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:bg-slate-800/70'
                                }`}
                              >
                                <div className="text-xs font-semibold break-words">
                                  {t('admin.cardPopupFlightDirIn')}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug break-words">
                                  {t('admin.cardPopupFlightDirInHint')}
                                </div>
                              </button>
                            </div>
                            <p
                              data-testid="admin-card-popup-flight-dir-example"
                              className="text-[11px] font-mono-nums text-sky-300/90 break-words"
                            >
                              {t(
                                cardPopupCfg.flightDir === 'in'
                                  ? 'admin.cardPopupFlightDirInExample'
                                  : 'admin.cardPopupFlightDirOutExample',
                                {
                                  slot: t(
                                    `admin.cardPopupSlot.${cardPopupCfg.laneMap.hpLoss}` as const
                                  ),
                                }
                              )}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {CARD_POPUP_LANE_KINDS.map((kind: CardPopupLaneKind) => (
                              <label
                                key={kind}
                                className={`flex items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 ${
                                  !cardPopupCfg.lanesEnabled ? 'opacity-50' : ''
                                }`}
                              >
                                <span className="text-[11px] text-slate-300 truncate">
                                  {t(`admin.cardPopupLaneKind.${kind}` as const)}
                                </span>
                                <select
                                  data-testid={`admin-card-popup-lane-${kind}`}
                                  disabled={!cardPopupCfg.lanesEnabled}
                                  value={cardPopupCfg.laneMap[kind]}
                                  onChange={(e) =>
                                    adminUpdateConfig({
                                      cardPopupLaneMap: {
                                        ...cardPopupCfg.laneMap,
                                        [kind]: e.target.value as CardPopupLaneSlot,
                                      },
                                    })
                                  }
                                  className="h-8 px-2 rounded border border-slate-700 bg-slate-950 text-[11px] text-slate-200 shrink-0"
                                >
                                  {CARD_POPUP_ZONE_SLOTS.map((slot) => (
                                    <option key={slot} value={slot}>
                                      {t(`admin.cardPopupSlot.${slot}` as const)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            ))}
                          </div>
                          <AdminFieldHint
                            testId="admin-hint-card-popup-laneMap"
                            text={t('admin.hint.card-popup.laneMap')}
                          />
                          <p className="text-[11px] font-mono-nums text-sky-300/90">
                            {t('admin.cardPopupLaneTableExample', {
                              hpLoss: t(
                                `admin.cardPopupSlot.${cardPopupCfg.laneMap.hpLoss}` as const
                              ),
                              buff: t(
                                `admin.cardPopupSlot.${cardPopupCfg.laneMap.buff}` as const
                              ),
                            })}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <label className="space-y-1 block">
                              <span className="text-[11px] text-slate-400 block">
                                {t('admin.cardPopupFontMinPx')}
                              </span>
                              <input
                                type="number"
                                data-testid="admin-card-popup-font-min"
                                min={CARD_POPUP_FONT_MIN_LIMIT_PX}
                                max={CARD_POPUP_FONT_MAX_LIMIT_PX}
                                value={cardPopupCfg.fontMinPx}
                                onChange={(e) => {
                                  const next = sanitizeCardPopupFontSizes({
                                    minPx: Number(e.target.value),
                                    normalPx: cardPopupCfg.fontNormalPx,
                                    maxPx: cardPopupCfg.fontMaxPx,
                                  });
                                  adminUpdateConfig({
                                    cardPopupFontMinPx: next.fontMinPx,
                                    cardPopupFontNormalPx: next.fontNormalPx,
                                    cardPopupFontMaxPx: next.fontMaxPx,
                                  });
                                }}
                                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                              />
                              <p
                                data-testid="admin-card-popup-font-min-example"
                                className="text-[11px] font-mono-nums text-sky-300/90"
                              >
                                {t('admin.cardPopupFontMinExample', {
                                  px: cardPopupCfg.fontMinPx,
                                })}
                              </p>
                              <AdminFieldHint
                                testId="admin-hint-card-popup-fontMinPx"
                                text={t('admin.hint.card-popup.fontMinPx')}
                              />
                            </label>

                            <label className="space-y-1 block">
                              <span className="text-[11px] text-slate-400 block">
                                {t('admin.cardPopupFontNormalPx')}
                              </span>
                              <input
                                type="number"
                                data-testid="admin-card-popup-font-normal"
                                min={CARD_POPUP_FONT_MIN_LIMIT_PX}
                                max={CARD_POPUP_FONT_MAX_LIMIT_PX}
                                value={cardPopupCfg.fontNormalPx}
                                onChange={(e) => {
                                  const next = sanitizeCardPopupFontSizes({
                                    minPx: cardPopupCfg.fontMinPx,
                                    normalPx: Number(e.target.value),
                                    maxPx: cardPopupCfg.fontMaxPx,
                                  });
                                  adminUpdateConfig({
                                    cardPopupFontMinPx: next.fontMinPx,
                                    cardPopupFontNormalPx: next.fontNormalPx,
                                    cardPopupFontMaxPx: next.fontMaxPx,
                                  });
                                }}
                                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                              />
                              <p
                                data-testid="admin-card-popup-font-normal-example"
                                className="text-[11px] font-mono-nums text-sky-300/90"
                              >
                                {t('admin.cardPopupFontNormalExample', {
                                  px: cardPopupCfg.fontNormalPx,
                                })}
                              </p>
                              <AdminFieldHint
                                testId="admin-hint-card-popup-fontNormalPx"
                                text={t('admin.hint.card-popup.fontNormalPx')}
                              />
                            </label>

                            <label className="space-y-1 block">
                              <span className="text-[11px] text-slate-400 block">
                                {t('admin.cardPopupFontMaxPx')}
                              </span>
                              <input
                                type="number"
                                data-testid="admin-card-popup-font-max"
                                min={CARD_POPUP_FONT_MIN_LIMIT_PX}
                                max={CARD_POPUP_FONT_MAX_LIMIT_PX}
                                value={cardPopupCfg.fontMaxPx}
                                onChange={(e) => {
                                  const next = sanitizeCardPopupFontSizes({
                                    minPx: cardPopupCfg.fontMinPx,
                                    normalPx: cardPopupCfg.fontNormalPx,
                                    maxPx: Number(e.target.value),
                                  });
                                  adminUpdateConfig({
                                    cardPopupFontMinPx: next.fontMinPx,
                                    cardPopupFontNormalPx: next.fontNormalPx,
                                    cardPopupFontMaxPx: next.fontMaxPx,
                                  });
                                }}
                                className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                              />
                              <p
                                data-testid="admin-card-popup-font-max-example"
                                className="text-[11px] font-mono-nums text-sky-300/90"
                              >
                                {t('admin.cardPopupFontMaxExample', {
                                  px: cardPopupCfg.fontMaxPx,
                                })}
                              </p>
                              <AdminFieldHint
                                testId="admin-hint-card-popup-fontMaxPx"
                                text={t('admin.hint.card-popup.fontMaxPx')}
                              />
                            </label>
                          </div>
                        </div>

                        {(() => {
                          const radarPopupCfg = resolveRadarPopupConfig(adminConfig);
                          return (
                            <div
                              data-testid="admin-radar-popup-fields"
                              className="pt-2.5 border-t border-slate-800/80 space-y-2"
                            >
                              <p className="text-[11px] text-slate-400 leading-snug">
                                {t('admin.radarPopupSubtitle')}
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <label className="space-y-1 block">
                                  <span className="text-[11px] text-slate-400 block">
                                    {t('admin.radarPopupStartScalePct')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid="admin-radar-popup-start-scale"
                                    min={20}
                                    max={300}
                                    value={radarPopupCfg.startScalePct}
                                    onChange={(e) =>
                                      adminUpdateConfig({
                                        radarPopupStartScalePct:
                                          sanitizeRadarPopupStartScalePct(
                                            Number(e.target.value)
                                          ),
                                      })
                                    }
                                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <AdminFieldHint
                                    testId="admin-hint-card-popup-radarStartScalePct"
                                    text={t('admin.hint.card-popup.radarStartScalePct')}
                                  />
                                  <div
                                    data-testid="admin-radar-popup-start-scale-ex"
                                    className="text-[11px] text-amber-300/90 leading-snug"
                                  >
                                    {t('admin.cardPopup.radarStartScaleEx', {
                                      px: Number(
                                        ((14 * radarPopupCfg.startScalePct) / 100).toFixed(1)
                                      ),
                                    })}
                                  </div>
                                </label>

                                <label className="space-y-1 block">
                                  <span className="text-[11px] text-slate-400 block">
                                    {t('admin.radarPopupSmallScalePct')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid="admin-radar-popup-small-scale"
                                    min={20}
                                    max={300}
                                    value={radarPopupCfg.smallScalePct}
                                    onChange={(e) =>
                                      adminUpdateConfig({
                                        radarPopupSmallScalePct:
                                          sanitizeRadarPopupSmallScalePct(
                                            Number(e.target.value)
                                          ),
                                      })
                                    }
                                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <AdminFieldHint
                                    testId="admin-hint-card-popup-radarSmallScalePct"
                                    text={t('admin.hint.card-popup.radarSmallScalePct')}
                                  />
                                  <div
                                    data-testid="admin-radar-popup-small-scale-ex"
                                    className="text-[11px] text-amber-300/90 leading-snug"
                                  >
                                    {t('admin.cardPopup.radarSmallScaleEx', {
                                      px: Number(
                                        ((14 * radarPopupCfg.smallScalePct) / 100).toFixed(1)
                                      ),
                                    })}
                                  </div>
                                </label>

                                <label className="space-y-1 block">
                                  <span className="text-[11px] text-slate-400 block">
                                    {t('admin.radarPopupLargeScalePct')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid="admin-radar-popup-large-scale"
                                    min={20}
                                    max={300}
                                    value={radarPopupCfg.largeScalePct}
                                    onChange={(e) =>
                                      adminUpdateConfig({
                                        radarPopupLargeScalePct:
                                          sanitizeRadarPopupLargeScalePct(
                                            Number(e.target.value)
                                          ),
                                      })
                                    }
                                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <AdminFieldHint
                                    testId="admin-hint-card-popup-radarLargeScalePct"
                                    text={t('admin.hint.card-popup.radarLargeScalePct')}
                                  />
                                  <div
                                    data-testid="admin-radar-popup-large-scale-ex"
                                    className="text-[11px] text-amber-300/90 leading-snug"
                                  >
                                    {t('admin.cardPopup.radarLargeScaleEx', {
                                      px: Number(
                                        ((14 * radarPopupCfg.largeScalePct) / 100).toFixed(1)
                                      ),
                                    })}
                                  </div>
                                </label>

                                <label className="space-y-1 block">
                                  <span className="text-[11px] text-slate-400 block">
                                    {t('admin.radarPopupBigMaxUnits')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid="admin-radar-popup-big-max-units"
                                    min={1}
                                    value={radarPopupCfg.bigMaxUnits}
                                    onChange={(e) =>
                                      adminUpdateConfig({
                                        radarPopupBigMaxUnits:
                                          sanitizeRadarPopupBigMaxUnits(
                                            Number(e.target.value)
                                          ),
                                      })
                                    }
                                    className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <AdminFieldHint
                                    testId="admin-hint-card-popup-radarBigMaxUnits"
                                    text={t('admin.hint.card-popup.radarBigMaxUnits')}
                                  />
                                  <div
                                    data-testid="admin-radar-popup-big-max-units-ex"
                                    className="text-[11px] text-amber-300/90 leading-snug"
                                  >
                                    {t('admin.cardPopup.radarBigMaxUnitsEx', {
                                      x: radarPopupCfg.bigMaxUnits,
                                    })}
                                  </div>
                                </label>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 14c. Ship Frames per Row (Medium & Large Card View) */}
                <AdminSection
                  id="card-frames"
                  title={t('admin.battleSection.cardFrames.title')}
                  description={t('admin.battleSection.cardFrames.desc')}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                    <CardFramesPerRowDraftInput
                      label={t('admin.cardFramesPerRowDesktop')}
                      value={sanitizeCardFramesPerRowDesktop(
                        adminConfig.cardFramesPerRowDesktop
                      )}
                      refWidthPx={560}
                      testId="admin-card-frames-desktop-input"
                      exampleTestId="admin-card-frames-desktop-example"
                      warningTestId="admin-card-frames-desktop-warning"
                      hintText={t('admin.hint.card-frames.desktop')}
                      hintTestId="admin-hint-card-frames-desktop"
                      sanitize={sanitizeCardFramesPerRowDesktop}
                      onCommit={(next) =>
                        adminUpdateConfig({ cardFramesPerRowDesktop: next })
                      }
                    />
                    <CardFramesPerRowDraftInput
                      label={t('admin.cardFramesPerRowPhone')}
                      value={sanitizeCardFramesPerRowPhone(
                        adminConfig.cardFramesPerRowPhone
                      )}
                      refWidthPx={330}
                      testId="admin-card-frames-phone-input"
                      exampleTestId="admin-card-frames-phone-example"
                      warningTestId="admin-card-frames-phone-warning"
                      hintText={t('admin.hint.card-frames.phone')}
                      hintTestId="admin-hint-card-frames-phone"
                      sanitize={sanitizeCardFramesPerRowPhone}
                      onCommit={(next) =>
                        adminUpdateConfig({ cardFramesPerRowPhone: next })
                      }
                    />
                  </div>
                </AdminSection>

                {/* 13. Status Display Defaults */}
                <AdminSection
                  id="status-defaults"
                  title={t('admin.battleSection.statusDefaults.title')}
                  description={t('admin.battleSection.statusDefaults.desc')}
                >
                  {(() => {
                    const effDefaults: Required<StatusDisplayDefaults> = {
                      ...BUILTIN_STATUS_DISPLAY_DEFAULTS,
                      ...(adminConfig.statusDisplayDefaults ?? {}),
                      statusChipSize: sanitizeStatusChipSize(
                        adminConfig.statusDisplayDefaults?.statusChipSize,
                        DEFAULT_STATUS_CHIP_SIZE
                      ),
                    };
                    const patchStatusDefaults = (
                      patch: Partial<StatusDisplayDefaults>
                    ) => {
                      adminUpdateConfig({
                        statusDisplayDefaults: {
                          ...effDefaults,
                          ...patch,
                        },
                      });
                    };
                    return (
                      <div
                        data-testid="admin-status-defaults-section"
                        className="space-y-3 min-w-0"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                              {t('admin.statusDefaultsTitle')}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {t('admin.statusDefaultsSubtitle')}
                            </p>
                          </div>
                          <button
                            type="button"
                            data-testid="admin-status-defaults-reset"
                            onClick={() => {
                              adminUpdateConfig({
                                statusDisplayDefaults: {
                                  ...BUILTIN_STATUS_DISPLAY_DEFAULTS,
                                },
                              });
                              flash(t('admin.statusDefaultsReset'));
                            }}
                            className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t('admin.statusDefaultsReset')}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.statusDefaultsBadgeLayout')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.statusBadgeLayout')}
                            </span>
                            <select
                              data-testid="admin-status-default-layout"
                              value={effDefaults.badgeLayout}
                              onChange={(e) =>
                                patchStatusDefaults({
                                  badgeLayout: e.target.value as StatusBadgeLayout,
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                            >
                              <option value="B">B (Default)</option>
                              <option value="A">A</option>
                            </select>
                          </label>

                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.statusDefaultsChipSize')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.statusChipSize')}
                            </span>
                            <select
                              data-testid="admin-status-default-chip-size"
                              value={sanitizeStatusChipSize(
                                effDefaults.statusChipSize,
                                DEFAULT_STATUS_CHIP_SIZE
                              )}
                              onChange={(e) =>
                                patchStatusDefaults({
                                  statusChipSize: sanitizeStatusChipSize(
                                    e.target.value,
                                    DEFAULT_STATUS_CHIP_SIZE
                                  ) as StatusChipSizeSetting,
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs"
                            >
                              {STATUS_CHIP_SIZE_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt === 'small'
                                    ? t('statusUi.chipSizeSmall')
                                    : opt === 'medium'
                                    ? t('statusUi.chipSizeMedium')
                                    : t('statusUi.chipSizeLarge')}
                                </option>
                              ))}
                            </select>
                            {(() => {
                              const curSize = sanitizeStatusChipSize(
                                effDefaults.statusChipSize,
                                DEFAULT_STATUS_CHIP_SIZE
                              );
                              const spec = resolveStatusChipSizeSpec('sm', curSize);
                              return (
                                <div
                                  data-testid="admin-status-default-chip-size-ex"
                                  className="text-[11px] text-amber-300/90 leading-snug"
                                >
                                  {t('statusUi.chipSizeExample', {
                                    frame: spec.boxPx,
                                    glyph: spec.iconFontPx,
                                    text: spec.valueFontPx,
                                  })}
                                </div>
                              );
                            })()}
                          </label>

                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.statusDefaultsPhoneRows')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.statusPhoneRows')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-status-default-phone-rows"
                              min={1}
                              max={5}
                              value={effDefaults.phoneRows}
                              onChange={(e) =>
                                patchStatusDefaults({
                                  phoneRows: clampStatusAreaRows(
                                    e.target.value,
                                    effDefaults.phoneRows
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <div
                              data-testid="admin-status-default-phone-rows-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.statusDefaults.rowsEx', {
                                x: effDefaults.phoneRows,
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.statusDefaultsDesktopRows')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.statusDesktopRows')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-status-default-desktop-rows"
                              min={1}
                              max={5}
                              value={effDefaults.desktopRows}
                              onChange={(e) =>
                                patchStatusDefaults({
                                  desktopRows: clampStatusAreaRows(
                                    e.target.value,
                                    effDefaults.desktopRows
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <div
                              data-testid="admin-status-default-desktop-rows-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.statusDefaults.rowsEx', {
                                x: effDefaults.desktopRows,
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.statusDefaultsPlayerPhoneRows')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.statusPlayerPhoneRows')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-status-default-player-phone-rows"
                              min={1}
                              max={2}
                              value={effDefaults.playerPhoneRows}
                              onChange={(e) =>
                                patchStatusDefaults({
                                  playerPhoneRows: clampPlayerStatusRows(
                                    e.target.value,
                                    effDefaults.playerPhoneRows
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <div
                              data-testid="admin-status-default-player-phone-rows-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.statusDefaults.rowsEx', {
                                x: effDefaults.playerPhoneRows,
                              })}
                            </div>
                          </label>

                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.statusDefaultsPlayerDesktopRows')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.statusPlayerDesktopRows')}
                            </span>
                            <input
                              type="number"
                              data-testid="admin-status-default-player-desktop-rows"
                              min={1}
                              max={2}
                              value={effDefaults.playerDesktopRows}
                              onChange={(e) =>
                                patchStatusDefaults({
                                  playerDesktopRows: clampPlayerStatusRows(
                                    e.target.value,
                                    effDefaults.playerDesktopRows
                                  ),
                                })
                              }
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <div
                              data-testid="admin-status-default-player-desktop-rows-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.statusDefaults.rowsEx', {
                                x: effDefaults.playerDesktopRows,
                              })}
                            </div>
                          </label>
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 14b. Battle Log Expanded Recent Rounds */}
                <AdminSection
                  id="log-rounds"
                  title={t('admin.battleSection.logRounds.title')}
                  description={t('admin.battleSection.logRounds.desc')}
                >
                  <LogExpandedRoundsDraftInput
                    value={sanitizeLogExpandedRecentRounds(
                      adminConfig.logExpandedRecentRounds
                    )}
                    onCommit={(next) =>
                      adminUpdateConfig({ logExpandedRecentRounds: next })
                    }
                  />
                </AdminSection>

                {/* 14c. Notice Banner Auto-Close Duration & Opacity */}
                <AdminSection
                  id="notice-banner"
                  title={t('admin.displaySection.notice.title')}
                  description={t('admin.displaySection.notice.desc')}
                >
                  {(() => {
                    const effNoticeDurationSec = sanitizeNoticeDurationSec(
                      adminConfig.noticeDurationSec
                    );
                    const effBannerOpacityPct = sanitizeBannerOpacityPct(
                      adminConfig.ui?.bannerOpacityPct
                    );
                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* Notice Banner Auto-Close Duration */}
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.noticeDurationSec')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.noticeDurationSec')}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={120}
                              data-testid="admin-notice-duration-input"
                              value={effNoticeDurationSec}
                              onChange={(e) => {
                                const raw =
                                  e.target.value === ''
                                    ? 0
                                    : Number(e.target.value);
                                adminUpdateConfig({
                                  noticeDurationSec:
                                    sanitizeNoticeDurationSec(raw),
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <div
                              data-testid="admin-notice-duration-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {effNoticeDurationSec === 0
                                ? t('admin.noticeBanner.durationOffEx')
                                : t('admin.noticeBanner.durationEx', {
                                    x: effNoticeDurationSec,
                                  })}
                            </div>
                          </label>

                          {/* Notice Banner Background Opacity */}
                          <label className="space-y-1 block min-w-0">
                            <span className="text-[11px] text-slate-300 font-medium block">
                              {t('admin.bannerOpacityPct')}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block">
                              {t('admin.fieldDesc.bannerOpacityPct')}
                            </span>
                            <input
                              type="number"
                              min={MIN_BANNER_OPACITY_PCT}
                              max={MAX_BANNER_OPACITY_PCT}
                              data-testid="admin-banner-opacity-input"
                              value={effBannerOpacityPct}
                              onChange={(e) => {
                                const raw =
                                  e.target.value === ''
                                    ? 0
                                    : Number(e.target.value);
                                adminUpdateConfig({
                                  ui: {
                                    ...adminConfig.ui,
                                    bannerOpacityPct:
                                      sanitizeBannerOpacityPct(raw),
                                  },
                                });
                              }}
                              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                            />
                            <AdminFieldHint
                              testId="admin-hint-notice-banner-opacity"
                              text={t('admin.hint.noticeBanner.opacity')}
                            />
                            <div
                              data-testid="admin-banner-opacity-ex"
                              className="text-[11px] text-amber-300/90 leading-snug"
                            >
                              {t('admin.noticeBanner.opacityEx', {
                                x: effBannerOpacityPct,
                              })}
                            </div>
                          </label>
                        </div>

                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            data-testid="admin-notice-banner-reset"
                            onClick={() => {
                              adminUpdateConfig({
                                noticeDurationSec: DEFAULT_NOTICE_DURATION_SEC,
                                ui: {
                                  ...adminConfig.ui,
                                  bannerOpacityPct: DEFAULT_BANNER_OPACITY_PCT,
                                },
                              });
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700/80 text-xs text-slate-200 cursor-pointer"
                          >
                            {t('admin.noticeBanner.resetBtn')}
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 14d. Player Extra Info */}
                <AdminSection
                  id="player-extra-info"
                  title={t('admin.displaySection.extraInfo.title')}
                  description={t('admin.displaySection.extraInfo.desc')}
                >
                  {(() => {
                    const enabled = Boolean(adminConfig.ui?.showAdditionalInfo);
                    return (
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            data-testid="admin-show-additional-info-checkbox"
                            checked={enabled}
                            onChange={(e) => {
                              adminUpdateConfig({
                                ui: {
                                  ...adminConfig.ui,
                                  showAdditionalInfo: e.target.checked,
                                },
                              });
                            }}
                            className="h-4 w-4 accent-amber-500 cursor-pointer"
                          />
                          <span className="font-medium">
                            {t('admin.extraInfo.toggleLabel')}
                          </span>
                        </label>
                        <AdminFieldHint
                          testId="admin-hint-player-extra-info-toggle"
                          text={t('admin.hint.player-extra-info.toggle')}
                        />
                        <div
                          data-testid="admin-show-additional-info-ex"
                          className="text-[11px] text-amber-300/90 leading-snug"
                        >
                          {t(
                            enabled
                              ? 'admin.extraInfo.exOn'
                              : 'admin.extraInfo.exOff'
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>
              </div>
          )}

          {/* 6. CAMPAIGN TAB */}
          {shownTab === 'campaign' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                <AdminGroup id="world">
                <AdminSection
                  id="campaign-map-pack"
                  title={t('admin.campaignSection.mapPack.title')}
                  description={t('admin.campaignSection.mapPack.desc')}
                  defaultOpen
                >
                  <MapPackAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="campaign-world-gen"
                  title={t('admin.campaignSection.worldGen.title')}
                  description={t('admin.campaignSection.worldGen.desc')}
                >
                  <WorldGenAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="campaign-world-clock"
                  title={t('admin.worldClock.sectionTitle')}
                  description={t('admin.worldClock.sectionDesc')}
                >
                  <WorldClockAdminBlock onFlash={flash} />
                </AdminSection>

                {/* 4. Campaign Month & Unlock Sectors (1 field <= 8) */}
                <AdminSection
                  id="campaign-month"
                  title={t('admin.campaignSection.month.title')}
                  description={t('admin.campaignSection.month.desc')}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[11px] text-slate-400 leading-snug block">
                        {t('admin.fieldDesc.campaignMonth')}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-300">
                          {t('admin.campaignMonth')}
                        </span>
                        <input
                          type="number"
                          data-testid="admin-campaign-month-input"
                          min={1}
                          max={999}
                          value={monthInput}
                          onChange={(e) => setMonthInput(e.target.value)}
                          className="w-20 h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminSetCampaignMonth(Number(monthInput) || 1);
                            flash(`Month → ${monthInput}`);
                          }}
                          className="h-9 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                        >
                          {t('admin.campaignSetMonth')}
                        </button>
                      </div>
                      <div
                        data-testid="admin-campaign-month-ex"
                        className="text-[11px] text-amber-300/90 leading-snug font-mono-nums"
                      >
                        {t('admin.campaignMonthEx', {
                          x: Math.max(
                            1,
                            Math.min(999, Math.floor(Number(monthInput) || 1))
                          ),
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        adminUnlockAllSectors();
                        flash(t('admin.unlockAllSectors'));
                      }}
                      className="h-9 px-3.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-semibold text-xs cursor-pointer shrink-0"
                    >
                      {t('admin.unlockAllSectors')}
                    </button>
                  </div>
                </AdminSection>

                <AdminSection
                  id="starter-support"
                  title={t('admin.starterSupport.sectionTitle')}
                  description={t('admin.starterSupport.sectionDesc')}
                >
                  <StarterSupportAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="world-level"
                  title={t('admin.worldLevel.sectionTitle')}
                  description={t('admin.worldLevel.sectionDesc')}
                >
                  <WorldLevelAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="rookie-boost"
                  title={t('admin.rookieBoost.sectionTitle')}
                  description={t('admin.rookieBoost.sectionDesc')}
                >
                  <RookieBoostAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="event-caps"
                  title={t('admin.eventCaps.sectionTitle')}
                  description={t('admin.eventCaps.sectionDesc')}
                >
                  <EventCapsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="threat"
                  title={t('admin.threat.sectionTitle')}
                  description={t('admin.threat.sectionDesc')}
                >
                  <ThreatAdminBlock onFlash={flash} />
                </AdminSection>
                </AdminGroup>

                <AdminGroup id="world-bases">
                {/* 5. Base Control & Enemy Raids (1 field <= 8) */}
                <AdminSection
                  id="campaign-bases"
                  title={t('admin.campaignSection.bases.title')}
                  description={t('admin.campaignSection.bases.desc')}
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="text-xs font-bold text-amber-300">
                        {t('admin.campaignBasesTitle')}
                      </div>
                      <label className="inline-flex items-start gap-2 text-xs text-slate-200 cursor-pointer select-none min-w-0">
                        <input
                          type="checkbox"
                          data-testid="admin-ignore-frontline"
                          checked={Boolean(adminConfig.ignoreFrontline)}
                          onChange={(e) => {
                            adminUpdateConfig({
                              ignoreFrontline: e.target.checked,
                            });
                            flash(t('admin.campaignIgnoreFrontline'));
                          }}
                          className="w-4 h-4 mt-0.5 accent-amber-400 shrink-0"
                        />
                        <span className="min-w-0">
                          <span className="block">
                            {t('admin.campaignIgnoreFrontline')}
                          </span>
                          <span className="text-[11px] text-slate-400 leading-snug block font-normal">
                            {t('admin.fieldDesc.campaignIgnoreFrontline')}
                          </span>
                        </span>
                      </label>
                    </div>
                    <div className="divide-y divide-slate-800/80">
                      {SECTORS_CATALOG.map((sec) => {
                        const bs = pilot.baseStates[sec.id];
                        return (
                          <div
                            key={sec.id}
                            className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-100 truncate">
                                {getSectorName(lang, sec.id)}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {bs?.faction ?? 'hostile'} ·{' '}
                                {bs?.status ?? 'operational'}
                                {bs?.underAttack ? ' · UNDER ATTACK' : ''}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  adminSetBaseFaction(sec.id, 'allied');
                                  flash(`${getSectorName(lang, sec.id)} → Allied`);
                                }}
                                className="h-8 px-2.5 rounded border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                              >
                                {t('admin.campaignCapture')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  adminSetBaseFaction(sec.id, 'neutral');
                                  flash(
                                    `${getSectorName(lang, sec.id)} → Neutral`
                                  );
                                }}
                                className="h-8 px-2.5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
                              >
                                {t('admin.campaignNeutral')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  adminSetBaseFaction(sec.id, 'hostile');
                                  flash(
                                    `${getSectorName(lang, sec.id)} → Hostile`
                                  );
                                }}
                                className="h-8 px-2.5 rounded border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-[11px] font-semibold cursor-pointer"
                              >
                                {t('admin.campaignHostile')}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  adminTriggerEnemyAttack(sec.id);
                                  flash(`Raid → ${getSectorName(lang, sec.id)}`);
                                }}
                                className="h-8 px-2.5 rounded border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-semibold cursor-pointer"
                              >
                                {t('admin.campaignTriggerAttack')}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </AdminSection>

                <AdminSection
                  id="campaign-base-siege"
                  title={t('admin.campaignSection.baseSiege.title')}
                  description={t('admin.campaignSection.baseSiege.desc')}
                >
                  <BaseSiegeAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="campaign-base-buffs"
                  title={t('admin.campaignSection.baseBuffs.title')}
                  description={t('admin.campaignSection.baseBuffs.desc')}
                >
                  <BaseBuffsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="campaign-nation-buffs"
                  title={t('admin.campaignSection.nationBuffs.title')}
                  description={t('admin.campaignSection.nationBuffs.desc')}
                >
                  <NationBuffsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    t={t}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="campaign-base-types"
                  title={t('admin.campaignSection.baseTypes.title')}
                  description={t('admin.campaignSection.baseTypes.desc')}
                >
                  <BaseTypesAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                {/* 6. Space Pirates (9 fields > 8) */}
                <AdminSection
                  id="campaign-pirates"
                  title={t('admin.campaignSection.pirates.title')}
                  description={t('admin.campaignSection.pirates.desc')}
                >
                  <PirateAdminBlock flash={flash} />
                </AdminSection>
                </AdminGroup>
              </div>
          )}

          {/* 6b. BASE LIFE TAB */}
          {shownTab === 'baselife' && tab === shownTab && (
            <div className="space-y-3 min-w-0">
              <AdminSectionsToolbar
                collapseLabel={t('admin.collapseAll')}
                expandLabel={t('admin.expandAll')}
              />

              <AdminGroup id="baselife-switches">
                <AdminSection
                  id="baselife-switches"
                  title={t('admin.baselifeSection.switches.title')}
                  description={t('admin.baselifeSection.switches.desc')}
                >
                  <BaseLifeSwitchesBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="baselife-tiers">
                <AdminSection
                  id="baselife-tiers"
                  title={t('admin.baselifeSection.tiers.title')}
                  description={t('admin.baselifeSection.tiers.desc')}
                >
                  <BaseLifeTiersBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-capital-scale"
                  title={t('admin.baselifeSection.capitalScale.title')}
                  description={t('admin.baselifeSection.capitalScale.desc')}
                >
                  <BaseLifeCapitalScaleBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="baselife-population">
                <AdminSection
                  id="baselife-population"
                  title={t('admin.baselifeSection.population.title')}
                  description={t('admin.baselifeSection.population.desc')}
                >
                  <BaseLifePopulationBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="baselife-security">
                <AdminSection
                  id="baselife-security"
                  title={t('admin.baselifeSection.security.title')}
                  description={t('admin.baselifeSection.security.desc')}
                >
                  <BaseLifeSecurityBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-clashes"
                  title={t('admin.baselifeSection.clashes.title')}
                  description={t('admin.baselifeSection.clashes.desc')}
                >
                  <BaseLifeClashesBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="baselife-garrison">
                <AdminSection
                  id="baselife-garrison"
                  title={t('admin.baselifeSection.garrison.title')}
                  description={t('admin.baselifeSection.garrison.desc')}
                >
                  <BaseLifeGarrisonBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-chivien"
                  title={t('admin.baselifeSection.chivien.title')}
                  description={t('admin.baselifeSection.chivien.desc')}
                >
                  <BaseLifeChiVienBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="baselife-economy">
                <AdminSection
                  id="baselife-supply"
                  title={t('admin.baselifeSection.supply.title')}
                  description={t('admin.baselifeSection.supply.desc')}
                >
                  <BaseLifeSupplyBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-economy"
                  title={t('admin.baselifeSection.economy.title')}
                  description={t('admin.baselifeSection.economy.desc')}
                >
                  <BaseLifeEconomyBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-trade"
                  title={t('admin.baselifeSection.trade.title')}
                  description={t('admin.baselifeSection.trade.desc')}
                >
                  <BaseLifeTradeBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="baselife-buildings">
                <AdminSection
                  id="baselife-buildings"
                  title={t('admin.baselifeSection.buildings.title')}
                  description={t('admin.baselifeSection.buildings.desc')}
                >
                  <BaseLifeBuildingsBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-building-catalog"
                  title={t('admin.baselifeSection.buildingCatalog.title')}
                  description={t('admin.baselifeSection.buildingCatalog.desc')}
                >
                  <BuildingCatalogAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-building-rules"
                  title={t('admin.baselifeSection.buildingRules.title')}
                  description={t('admin.baselifeSection.buildingRules.desc')}
                >
                  <BuildingRulesAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-traits"
                  title={t('admin.baselifeSection.traits.title')}
                  description={t('admin.baselifeSection.traits.desc')}
                >
                  <BaseLifeTraitsBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-combat-skills"
                  title={t('admin.baselifeSection.combatSkills.title')}
                  description={t('admin.baselifeSection.combatSkills.desc')}
                >
                  <BaseCombatSkillsAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-cruise-missile"
                  title={t('admin.baselifeSection.cruiseMissile.title')}
                  description={t('admin.baselifeSection.cruiseMissile.desc')}
                >
                  <CruiseMissileAdminBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="baselife-residents">
                <AdminSection
                  id="baselife-nano"
                  title={t('admin.baselifeSection.nano.title')}
                  description={t('admin.baselifeSection.nano.desc')}
                >
                  <BaseLifeNanoAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-jobs"
                  title={t('admin.baselifeSection.jobs.title')}
                  description={t('admin.baselifeSection.jobs.desc')}
                >
                  <BaseLifeJobsAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-mood"
                  title={t('admin.baselifeSection.mood.title')}
                  description={t('admin.baselifeSection.mood.desc')}
                >
                  <BaseLifeMoodAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-migration"
                  title={t('admin.baselifeSection.migration.title')}
                  description={t('admin.baselifeSection.migration.desc')}
                >
                  <BaseLifeMigrationAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-camp"
                  title={t('admin.baselifeSection.camp.title')}
                  description={t('admin.baselifeSection.camp.desc')}
                >
                  <BaseLifeCampAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-relocation"
                  title={t('admin.baselifeSection.relocation.title')}
                  description={t('admin.baselifeSection.relocation.desc')}
                >
                  <BaseLifeRelocationAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-gov-aid"
                  title={t('admin.baselifeSection.govAid.title')}
                  description={t('admin.baselifeSection.govAid.desc')}
                >
                  <BaseLifeGovAidAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="baselife-production"
                  title={t('admin.baselifeSection.production.title')}
                  description={t('admin.baselifeSection.production.desc')}
                >
                  <BaseLifeProductionAdminBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>
            </div>
          )}

          {/* 6c. NATION TAB */}
          {shownTab === 'nation' && tab === shownTab && (
            <div className="space-y-3 min-w-0">
              <AdminSectionsToolbar
                collapseLabel={t('admin.collapseAll')}
                expandLabel={t('admin.expandAll')}
              />

              <AdminGroup id="nation-switches">
                <AdminSection
                  id="nation-switches"
                  title={t('admin.nationSection.switches.title')}
                  description={t('admin.nationSection.switches.desc')}
                >
                  <NationSwitchesBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="nation-managers">
                <AdminSection
                  id="nation-hr"
                  title={t('admin.nationSection.hr.title')}
                  description={t('admin.nationSection.hr.desc')}
                >
                  <NationHrBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-manager-effects"
                  title={t('admin.nationSection.managerEffects.title')}
                  description={t('admin.nationSection.managerEffects.desc')}
                >
                  <NationManagerEffectsBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="nation-inbox">
                <AdminSection
                  id="nation-inbox-auto"
                  title={t('admin.nationSection.inboxAuto.title')}
                  description={t('admin.nationSection.inboxAuto.desc')}
                >
                  <NationInboxAutoBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-inbox-risk"
                  title={t('admin.nationSection.inboxRisk.title')}
                  description={t('admin.nationSection.inboxRisk.desc')}
                >
                  <NationRiskBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-withdraw"
                  title={t('admin.nationSection.withdraw.title')}
                  description={t('admin.nationSection.withdraw.desc')}
                >
                  <NationWithdrawBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-base-reinforce"
                  title={t('baseReinforce.admin.sectionTitle')}
                  description={t('baseReinforce.admin.sectionDesc')}
                >
                  <BaseReinforceAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="nation-civil-force"
                  title={t('civilForce.admin.sectionTitle')}
                  description={t('civilForce.admin.sectionDesc')}
                >
                  <CivilForceAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="nation-secretaries"
                  title={t('sec.admin.sectionTitle')}
                  description={t('sec.admin.sectionDesc')}
                >
                  <SecretariesAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="nation-policies">
                <AdminSection
                  id="nation-policies"
                  title={t('admin.nationSection.policies.title')}
                  description={t('admin.nationSection.policies.desc')}
                >
                  <NationPoliciesBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-council"
                  title={t('admin.nationSection.council.title')}
                  description={t('admin.nationSection.council.desc')}
                >
                  <NationCouncilBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="nation-enemy">
                <AdminSection
                  id="nation-enemy-faction"
                  title={t('admin.nationSection.enemyFaction.title')}
                  description={t('admin.nationSection.enemyFaction.desc')}
                >
                  <NationEnemyBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-enemy-doctrines"
                  title={t('admin.nationSection.enemyDoctrines.title')}
                  description={t('admin.nationSection.enemyDoctrines.desc')}
                >
                  <NationEnemyDoctrinesBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-enemy-economy"
                  title={t('admin.nationSection.enemyEconomy.title')}
                  description={t('admin.nationSection.enemyEconomy.desc')}
                >
                  <NationEnemyEconomyBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-enemy-intel"
                  title={t('admin.nationSection.enemyIntel.title')}
                  description={t('admin.nationSection.enemyIntel.desc')}
                >
                  <NationEnemyIntelBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-intel-merchant"
                  title={t('admin.nationSection.intelMerchant.title')}
                  description={t('admin.nationSection.intelMerchant.desc')}
                >
                  <NationIntelMerchantAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-storyteller"
                  title={t('admin.nationSection.storyteller.title')}
                  description={t('admin.nationSection.storyteller.desc')}
                >
                  <NationStorytellerAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-supply-convoys"
                  title={t('admin.nationSection.supplyConvoys.title')}
                  description={t('admin.nationSection.supplyConvoys.desc')}
                >
                  <SupplyConvoysAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-fleet-events"
                  title={t('admin.nationSection.fleetEvents.title')}
                  description={t('admin.nationSection.fleetEvents.desc')}
                >
                  <FleetEventsAdminBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-gear-market"
                  title={t('admin.nationSection.gearMarket.title')}
                  description={t('admin.nationSection.gearMarket.desc')}
                >
                  <GearMarketAdminBlock onFlash={flash} />
                </AdminSection>
              </AdminGroup>

              <AdminGroup id="nation-fund">
                <AdminSection
                  id="nation-battle-fund"
                  title={t('admin.nationSection.battleFund.title')}
                  description={t('admin.nationSection.battleFund.desc')}
                >
                  <NationBattleFundBlock
                    onFlash={flash}
                    onOpenBattleSize={() => setTab('battle')}
                  />
                </AdminSection>

                <AdminSection
                  id="nation-wp-exchange"
                  title={t('admin.nationSection.wpExchange.title')}
                  description={t('admin.nationSection.wpExchange.desc')}
                >
                  <NationWpExchangeBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-base-aid"
                  title={t('admin.nationSection.baseAid.title')}
                  description={t('admin.nationSection.baseAid.desc')}
                >
                  <NationBaseAidBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-init"
                  title={t('admin.nationSection.init.title')}
                  description={t('admin.nationSection.init.desc')}
                >
                  <NationInitBlock onFlash={flash} />
                </AdminSection>

                <AdminSection
                  id="nation-fleet-hire"
                  title={t('admin.fleetHire.sectionTitle')}
                  description={t('admin.fleetHire.sectionDesc')}
                >
                  <FleetHireAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    t={t}
                  />
                </AdminSection>

                <AdminSection
                  id="nation-cmdr-fleets"
                  title={t('admin.cmdrFleets.sectionTitle')}
                  description={t('admin.cmdrFleets.sectionDesc')}
                >
                  <CommanderFleetsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    t={t}
                  />
                </AdminSection>

                <AdminSection
                  id="nation-muster"
                  title={t('admin.muster.title')}
                  description={t('admin.muster.desc')}
                >
                  <MusterAdminBlock />
                </AdminSection>
              </AdminGroup>
            </div>
          )}

          {/* 6b. EVENTS TAB */}
          {shownTab === 'events' && tab === shownTab && (
            <div className="space-y-3 min-w-0" data-testid="admin-tab-panel-events">
              <AdminSectionsToolbar
                collapseLabel={t('admin.collapseAll')}
                expandLabel={t('admin.expandAll')}
              />

              <AdminGroup id="events">
                <AdminSection
                  id="events-settings"
                  title={t('admin.eventsSection.settings.title')}
                  description={t('admin.eventsSection.settings.desc')}
                >
                  <EventSettingsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="events-world-fx"
                  title={t('worldFx.admin.sectionTitle')}
                  description={t('worldFx.admin.sectionDesc')}
                >
                  <WorldFxAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="events-world"
                  title={t('admin.eventsSection.world.title')}
                  description={t('admin.eventsSection.world.desc')}
                >
                  <Event3CatalogAdminBlock
                    layer="world"
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="events-nation"
                  title={t('admin.eventsSection.nation.title')}
                  description={t('admin.eventsSection.nation.desc')}
                >
                  <Event3CatalogAdminBlock
                    layer="nation"
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="events-base"
                  title={t('admin.eventsSection.base.title')}
                  description={t('admin.eventsSection.base.desc')}
                >
                  <Event3CatalogAdminBlock
                    layer="base"
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="events"
                  title={t('admin.events.sectionTitle')}
                  description={t('admin.events.sectionDesc')}
                >
                  <EventsAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    onFlash={flash}
                  />
                </AdminSection>

                <AdminSection
                  id="events-raids-last-hope"
                  title={t('raid.admin.sectionTitle')}
                  description={t('raid.admin.sectionDesc')}
                >
                  <RaidAdminBlock
                    adminConfig={adminConfig}
                    adminUpdateConfig={adminUpdateConfig}
                    pilot={pilot}
                    adminSetRaidMk={adminSetRaidMk}
                    adminSetRaidBar={adminSetRaidBar}
                    onFlash={flash}
                  />
                </AdminSection>
              </AdminGroup>
            </div>
          )}

          {/* 7. FORMATION TAB */}
          {shownTab === 'formation' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                {/* 1. Formation Row Capacities & Minimums (open by default) */}
                <AdminSection
                  id="formation-capacities"
                  title={t('admin.formationSection.capacities.title')}
                  description={t('admin.formationSection.capacities.desc')}
                  defaultOpen
                >
                  {(() => {
                    const maxCap = sanitizeMaxUnitsPerSide(
                      adminConfig.maxUnitsPerSide
                    );
                    const rowCaps = adminConfig.formation.rowCapacities;
                    const rowMins = adminConfig.formation.rowMinimums ?? {
                      front: 0,
                      middle: 0,
                      back: 0,
                    };
                    const total = adminConfig.formation.maxUnitsPerSide;
                    const sumMax =
                      rowCaps.front + rowCaps.middle + rowCaps.back;
                    const sumMin =
                      (rowMins.front ?? 0) +
                      (rowMins.middle ?? 0) +
                      (rowMins.back ?? 0);

                    return (
                      <div className="space-y-3 min-w-0">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 min-w-0">
                          {(
                            [
                              ['front', 'admin.formationRowFront'],
                              ['middle', 'admin.formationRowMiddle'],
                              ['back', 'admin.formationRowBack'],
                            ] as const
                          ).map(([row, rowTitleKey]) => {
                            const rowLabel = t(rowTitleKey);
                            const rowMax = rowCaps[row];
                            const rowMin = Math.min(
                              rowMax,
                              rowMins[row] ?? 0
                            );
                            const sampleExpected = Math.min(
                              12,
                              rowMin,
                              rowMax
                            );

                            return (
                              <div
                                key={row}
                                className="p-2.5 rounded border border-slate-800 bg-[#080C14] space-y-2.5 min-w-0"
                              >
                                <div className="text-xs font-bold text-slate-200">
                                  {rowLabel}
                                </div>

                                <label className="space-y-1 block min-w-0">
                                  <span className="text-xs text-slate-300 font-medium block">
                                    {t('admin.formationRowMax')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid={`admin-formation-${row}-max`}
                                    min={0}
                                    max={maxCap}
                                    value={rowMax}
                                    onChange={(e) => {
                                      const nextCap = Math.max(
                                        0,
                                        Math.min(
                                          maxCap,
                                          Math.floor(
                                            Number(e.target.value) || 0
                                          )
                                        )
                                      );
                                      const next = cloneFormationConfig(
                                        adminConfig.formation
                                      );
                                      next.rowCapacities[row] = nextCap;
                                      if (!next.rowMinimums) {
                                        next.rowMinimums = {
                                          front: 0,
                                          middle: 0,
                                          back: 0,
                                        };
                                      }
                                      if (next.rowMinimums[row] > nextCap) {
                                        next.rowMinimums[row] = nextCap;
                                      }
                                      adminUpdateConfig({ formation: next });
                                    }}
                                    className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <span
                                    data-testid={`admin-formation-${row}-max-example`}
                                    className="text-[11px] text-slate-400 leading-snug block"
                                  >
                                    {rowMax === 0
                                      ? t('admin.formationRowMaxZeroExample', {
                                          row: rowLabel,
                                        })
                                      : t('admin.formationRowMaxExample', {
                                          row: rowLabel,
                                          min: rowMin,
                                          max: rowMax,
                                        })}
                                  </span>
                                </label>

                                <label className="space-y-1 block min-w-0">
                                  <span className="text-xs text-slate-300 font-medium block">
                                    {t('admin.formationRowMin')}
                                  </span>
                                  <input
                                    type="number"
                                    data-testid={`admin-formation-${row}-min`}
                                    min={0}
                                    max={rowMax}
                                    value={rowMin}
                                    onChange={(e) => {
                                      const nextMin = Math.max(
                                        0,
                                        Math.min(
                                          rowMax,
                                          Math.floor(
                                            Number(e.target.value) || 0
                                          )
                                        )
                                      );
                                      const next = cloneFormationConfig(
                                        adminConfig.formation
                                      );
                                      if (!next.rowMinimums) {
                                        next.rowMinimums = {
                                          front: 0,
                                          middle: 0,
                                          back: 0,
                                        };
                                      }
                                      next.rowMinimums[row] = nextMin;
                                      adminUpdateConfig({ formation: next });
                                    }}
                                    className="w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                  />
                                  <span
                                    data-testid={`admin-formation-${row}-min-example`}
                                    className="text-[11px] text-slate-400 leading-snug block"
                                  >
                                    {rowMin === 0
                                      ? t('admin.formationRowMinZeroExample', {
                                          row: rowLabel,
                                          max: rowMax,
                                        })
                                      : t('admin.formationRowMinExample', {
                                          row: rowLabel,
                                          min: rowMin,
                                          max: rowMax,
                                          expected: sampleExpected,
                                        })}
                                  </span>
                                </label>
                              </div>
                            );
                          })}
                        </div>

                        <div className="space-y-0.5">
                          <AdminFieldHint
                            testId="admin-hint-formation-capacities-rowMax"
                            text={t('admin.hint.formation-capacities.rowMax')}
                          />
                          <AdminFieldHint
                            testId="admin-hint-formation-capacities-rowMin"
                            text={t('admin.hint.formation-capacities.rowMin')}
                          />
                        </div>

                        <label className="space-y-1 block min-w-0">
                          <span className="text-xs text-slate-300 font-medium block">
                            {t('admin.formationMaxPerSide')}
                          </span>
                          <span className="text-[11px] text-slate-400 leading-snug block">
                            {t('admin.fieldDesc.formationMaxPerSide')}
                          </span>
                          <input
                            type="number"
                            data-testid="admin-formation-max-per-side"
                            min={1}
                            max={maxCap}
                            value={total}
                            onChange={(e) => {
                              const nextMax = Math.max(
                                1,
                                Math.min(
                                  maxCap,
                                  Math.floor(Number(e.target.value) || 1)
                                )
                              );
                              const next = cloneFormationConfig(
                                adminConfig.formation
                              );
                              next.maxUnitsPerSide = nextMax;
                              adminUpdateConfig({ formation: next });
                            }}
                            className="w-full sm:max-w-xs h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <span
                            data-testid="admin-formation-max-per-side-example"
                            className="text-[11px] text-slate-400 leading-snug block"
                          >
                            {t('admin.formationMaxPerSideExample', {
                              total,
                              used: Math.min(12, total),
                              ceiling: maxCap,
                            })}
                          </span>
                        </label>

                        <div className="p-2.5 rounded border border-slate-800/90 bg-slate-950/60 space-y-1 text-xs">
                          <div
                            data-testid="admin-formation-block-summary"
                            className="text-slate-200 font-medium font-mono-nums"
                          >
                            {t('admin.formationBlockSummary', {
                              sumMax,
                              total,
                            })}
                          </div>
                          {sumMax < total && (
                            <div
                              data-testid="admin-formation-warn-sum-max"
                              className="text-amber-300 font-medium"
                            >
                              {t('admin.formationWarnSumMax', {
                                sumMax,
                                total,
                              })}
                            </div>
                          )}
                          {sumMin > total && (
                            <div
                              data-testid="admin-formation-warn-sum-min"
                              className="text-amber-300 font-medium"
                            >
                              {t('admin.formationWarnSumMin', {
                                sumMin,
                                total,
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </AdminSection>

                {/* 2. Per-Row Stat Modifiers (9 fields > 8) */}
                <AdminSection
                  id="formation-modifiers"
                  title={t('admin.formationSection.modifiers.title')}
                  description={t('admin.formationSection.modifiers.desc')}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-300">
                        {t('admin.formationModifiersTitle')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          adminUpdateConfig({
                            formation: cloneFormationConfig(
                              DEFAULT_FORMATION_CONFIG
                            ),
                          })
                        }
                        className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t('admin.formationResetDefaults')}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {FORMATION_ROWS.map((row: CombatRow) => {
                        const mod = adminConfig.formation.rowModifiers[row];
                        const rowLabel =
                          row === 'front'
                            ? t('formation.row.front')
                            : row === 'middle'
                            ? t('formation.row.middle')
                            : t('formation.row.back');

                        const updateMod = (
                          field: 'defensePct' | 'damagePct' | 'rangedDamagePct',
                          rawPct: number
                        ) => {
                          const clamped = Math.max(-80, Math.min(100, rawPct));
                          const next = cloneFormationConfig(
                            adminConfig.formation
                          );
                          next.rowModifiers[row][field] = clamped / 100;
                          adminUpdateConfig({ formation: next });
                        };

                        return (
                          <div
                            key={row}
                            className="p-3 rounded border border-slate-800 bg-[#080C14] space-y-2 min-w-0"
                          >
                            <div className="text-xs font-bold text-slate-200">
                              {rowLabel}
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <label className="space-y-1 block">
                                <span className="text-[11px] text-slate-400 block">
                                  {t('admin.formationDefMod')}
                                </span>
                                <input
                                  type="number"
                                  min={-80}
                                  max={100}
                                  value={Math.round(mod.defensePct * 100)}
                                  onChange={(e) =>
                                    updateMod(
                                      'defensePct',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                />
                              </label>
                              <label className="space-y-1 block">
                                <span className="text-[11px] text-slate-400 block">
                                  {t('admin.formationDmgMod')}
                                </span>
                                <input
                                  type="number"
                                  min={-80}
                                  max={100}
                                  value={Math.round(mod.damagePct * 100)}
                                  onChange={(e) =>
                                    updateMod(
                                      'damagePct',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                />
                              </label>
                              <label className="space-y-1 block">
                                <span className="text-[11px] text-slate-400 block">
                                  {t('admin.formationRangedDmgMod')}
                                </span>
                                <input
                                  type="number"
                                  min={-80}
                                  max={100}
                                  value={Math.round(mod.rangedDamagePct * 100)}
                                  onChange={(e) =>
                                    updateMod(
                                      'rangedDamagePct',
                                      Number(e.target.value) || 0
                                    )
                                  }
                                  className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {(() => {
                      const rm = adminConfig.formation.rowModifiers;
                      const fmtDef = (pct: number) => Math.round(100 * (1 + pct));
                      const fmtDmg = (pct: number) =>
                        Math.round(1000 * (1 + pct)).toLocaleString(
                          lang === 'vi' ? 'vi-VN' : 'en-US'
                        );
                      return (
                        <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                          <div>
                            <AdminFieldHint
                              testId="admin-hint-formation-modifiers-def"
                              text={t('admin.hint.formation-modifiers.def')}
                            />
                            <div
                              data-testid="admin-formation-mod-def-ex"
                              className="text-[11px] text-amber-300/90 leading-snug font-mono-nums"
                            >
                              {t('admin.formation.modDefEx', {
                                f: fmtDef(rm.front.defensePct),
                                m: fmtDef(rm.middle.defensePct),
                                b: fmtDef(rm.back.defensePct),
                              })}
                            </div>
                          </div>
                          <div>
                            <AdminFieldHint
                              testId="admin-hint-formation-modifiers-dmg"
                              text={t('admin.hint.formation-modifiers.dmg')}
                            />
                            <div
                              data-testid="admin-formation-mod-dmg-ex"
                              className="text-[11px] text-amber-300/90 leading-snug font-mono-nums"
                            >
                              {t('admin.formation.modDmgEx', {
                                f: fmtDmg(rm.front.damagePct),
                                m: fmtDmg(rm.middle.damagePct),
                                b: fmtDmg(rm.back.damagePct),
                              })}
                            </div>
                          </div>
                          <div>
                            <AdminFieldHint
                              testId="admin-hint-formation-modifiers-rangedDmg"
                              text={t('admin.hint.formation-modifiers.rangedDmg')}
                            />
                            <div
                              data-testid="admin-formation-mod-ranged-ex"
                              className="text-[11px] text-amber-300/90 leading-snug font-mono-nums"
                            >
                              {t('admin.formation.modRangedEx', {
                                f: fmtDmg(rm.front.rangedDamagePct),
                                m: fmtDmg(rm.middle.rangedDamagePct),
                                b: fmtDmg(rm.back.rangedDamagePct),
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </AdminSection>
              </div>
          )}

          {/* 8. SYSTEM TAB */}
          {shownTab === 'system' && tab === shownTab && (
              <div className="space-y-3 min-w-0">
                <AdminSectionsToolbar
                  collapseLabel={t('admin.collapseAll')}
                  expandLabel={t('admin.expandAll')}
                />

                <AdminGroup id="tools">
                  {/* 2. Test Cheats */}
                  <AdminSection
                    id="cheats"
                    title={t('admin.battleSection.cheats.title')}
                    description={t('admin.battleSection.cheats.desc')}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(
                        [
                          ['godMode', t('admin.godMode'), t('admin.fieldDesc.godMode')],
                          ['oneHitKills', t('admin.oneHit'), t('admin.fieldDesc.oneHitKills')],
                          ['alwaysWin', t('admin.alwaysWin'), t('admin.fieldDesc.alwaysWin')],
                          ['forceBoss', t('admin.battleForceBoss'), t('admin.fieldDesc.forceBoss')],
                        ] as const
                      ).map(([key, label, desc]) => (
                        <label
                          key={key}
                          className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-2 cursor-pointer min-w-0"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-slate-200 block">
                              {label}
                            </span>
                            <span className="text-[11px] text-slate-400 leading-snug block mt-0.5">
                              {desc}
                            </span>
                          </span>
                          <input
                            type="checkbox"
                            checked={Boolean(adminConfig[key])}
                            onChange={(e) =>
                              adminUpdateConfig({ [key]: e.target.checked })
                            }
                            className="w-4 h-4 mt-0.5 accent-amber-400 shrink-0"
                          />
                        </label>
                      ))}
                    </div>
                  </AdminSection>

                  {/* 15. Active Battle Live Controls */}
                  <AdminSection
                    id="live-battle"
                    title={t('admin.battleSection.liveBattle.title')}
                    description={t('admin.battleSection.liveBattle.desc')}
                  >
                    <div className="rounded border border-amber-500/30 bg-slate-900/50 p-3 flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-slate-200">
                            {t('admin.battleSkipRound')}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            value={skipRoundInput}
                            onChange={(e) => setSkipRoundInput(e.target.value)}
                            className="w-20 h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
                          />
                          <button
                            type="button"
                            disabled={!battle || Boolean(battle.summary)}
                            onClick={() => {
                              adminSkipBattleToRound(Number(skipRoundInput) || 1);
                              flash(`Round → ${skipRoundInput}`);
                            }}
                            className="h-9 px-3 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
                          >
                            {t('admin.battleSkipBtn')}
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {t('admin.fieldDesc.liveSkipRound')}
                        </p>
                        <div
                          data-testid="admin-live-skip-round-ex"
                          className="text-[11px] text-amber-300/90 leading-snug"
                        >
                          {t('admin.liveBattle.skipRoundEx', {
                            x: Math.max(
                              1,
                              Math.min(999, Math.round(Number(skipRoundInput) || 1))
                            ),
                          })}
                        </div>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <button
                          type="button"
                          disabled={!battle || Boolean(battle.summary)}
                          onClick={() => {
                            forceWinBattle();
                            setAdminPanelOpen(false);
                          }}
                          className="min-h-[40px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs cursor-pointer disabled:cursor-not-allowed"
                        >
                          {t('admin.battleInstantWin')}
                        </button>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {t('admin.fieldDesc.liveForceWin')}
                        </p>
                      </div>
                    </div>
                  </AdminSection>

                  {/* 11d. Give Supplies (test) */}
                  <AdminSection
                    id="supply-give-test"
                    title={t('admin.battleSection.supplyGive.title')}
                    description={t('admin.battleSection.supplyGive.desc')}
                  >
                    <SupplyGiveAdminBlock />
                  </AdminSection>
                </AdminGroup>

                <AdminGroup id="system">
                  {/* 1. Debug Toggle: Show Raw i18n Keys (1 field <= 8, open by default) */}
                  <AdminSection
                    id="system-i18n"
                    title={t('admin.systemSection.i18n.title')}
                    description={t('admin.systemSection.i18n.desc')}
                    defaultOpen
                  >
                  <label className="flex items-start justify-between gap-2 cursor-pointer min-w-0">
                    <span className="flex items-start gap-2 min-w-0 flex-1">
                      <Shield className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
                      <span className="min-w-0">
                        <span className="text-xs font-semibold text-slate-200 block">
                          {t('admin.systemRawI18n')}
                        </span>
                        <span className="text-[11px] text-slate-400 leading-snug block mt-0.5">
                          {t('admin.fieldDesc.systemRawI18n')}
                        </span>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={adminConfig.showRawI18nKeys}
                      onChange={(e) =>
                        adminUpdateConfig({ showRawI18nKeys: e.target.checked })
                      }
                      className="w-4 h-4 mt-0.5 accent-amber-400 shrink-0"
                    />
                  </label>
                </AdminSection>

                {/* 2. Export / Import Save JSON (1 input <= 8) */}
                <AdminSection
                  id="system-save"
                  title={t('admin.systemSection.save.title')}
                  description={t('admin.systemSection.save.desc')}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div className="text-xs font-bold text-amber-300">
                      {t('admin.systemExportTitle')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleCopyExport}
                        className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 text-sky-400" />
                        <span>{t('admin.systemExportCopy')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadExport}
                        className="h-9 px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{t('admin.systemExportDownload')}</span>
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      value={importJson}
                      onChange={(e) => setImportJson(e.target.value)}
                      placeholder={t('admin.systemImportPlaceholder')}
                      className="w-full p-2.5 rounded border border-slate-700 bg-[#070B12] text-xs font-mono text-slate-200"
                    />
                    <AdminFieldHint
                      testId="admin-hint-system-save-importJson"
                      text={t('admin.hint.system-save.importJson')}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={!importJson.trim()}
                        onClick={handleImportSave}
                        className="h-9 px-4 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{t('admin.systemImportBtn')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!confirmReset) {
                            setConfirmReset(true);
                            return;
                          }
                          setConfirmReset(false);
                          if (!isServerMode()) {
                            resetCampaign();
                            setAdminPanelOpen(false);
                            return;
                          }
                          void useAccountStore
                            .getState()
                            .resetCampaign()
                            .then((ok) => {
                              if (ok) setAdminPanelOpen(false);
                              else flash(t('title.eraseServerFailed'));
                            });
                        }}
                        className="h-9 px-4 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>
                          {confirmReset
                            ? t(
                                isServerMode()
                                  ? 'admin.systemResetConfirmServer'
                                  : 'admin.systemResetConfirm'
                              )
                            : t('admin.systemResetSave')}
                        </span>
                      </button>
                    </div>
                  </div>
                </AdminSection>

                {/* 3. Error Log Viewer */}
                <AdminSection
                  id="system-errors"
                  title={t('admin.systemSection.errors.title')}
                  description={t('admin.systemSection.errors.desc')}
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-rose-300">
                        {t('admin.systemErrorLog', { count: errorLogs.length })}
                      </span>
                      {errorLogs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => clearErrorLogs()}
                          className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {t('admin.systemClearErrors')}
                        </button>
                      )}
                    </div>
                    {errorLogs.length === 0 ? (
                      <div className="text-xs text-slate-500">
                        {t('admin.systemNoErrors')}
                      </div>
                    ) : (
                      <div className="max-h-40 overflow-y-auto space-y-1.5">
                        {errorLogs.map((entry) => (
                          <div
                            key={entry.id}
                            className="p-2 rounded border border-rose-500/30 bg-[#070B12] text-[11px] font-mono text-rose-200"
                          >
                            <div className="text-[10px] text-slate-400">
                              [{new Date(entry.timestamp).toLocaleTimeString()}]{' '}
                              {entry.source}
                            </div>
                            <div className="break-words">{entry.message}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </AdminSection>

                {/* 4. Live State Inspector */}
                <AdminSection
                  id="system-inspector"
                  title={t('admin.systemSection.inspector.title')}
                  description={t('admin.systemSection.inspector.desc')}
                >
                  <div className="space-y-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setShowInspector((v) => !v)}
                      className="text-xs font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                    >
                      {t('admin.systemInspector')} {showInspector ? '▾' : '▸'}
                    </button>
                    {showInspector && (
                      <pre className="max-h-60 overflow-auto rounded border border-slate-800 bg-[#070B12] p-2.5 text-[11px] font-mono text-slate-300">
                        {JSON.stringify(
                          {
                            pilotName: pilot.name,
                            activeGearId: pilot.activeGearId,
                            credits: pilot.credits,
                            warPoints: pilot.warPoints,
                            inventoryCount: pilot.inventory.length,
                            consumablesCount: (pilot.consumables ?? []).length,
                            shopStockTotal: shopStock.length,
                            shopStockAvailable: shopStock.filter(
                              (i) => !i.soldOut
                            ).length,
                            wpOffersAvailable: wpMarketOffers.filter(
                              (o) => !o.soldOut
                            ).length,
                            campaignMonth: pilot.campaignMonth,
                            inBattle: Boolean(battle),
                            battleRound: battle?.round ?? null,
                            adminConfig,
                          },
                          null,
                          2
                        )}
                      </pre>
                    )}
                  </div>
                  </AdminSection>

                  {/* 5. Library Content Source */}
                  <AdminSection
                    id="contentSource"
                    title={t('admin.systemSection.contentSource.title')}
                    description={t('admin.systemSection.contentSource.desc')}
                  >
                    <ContentSourceAdminBlock onFlash={flash} />
                  </AdminSection>

                  {/* 6. Config Online */}
                  <AdminSection
                    id="configOnline"
                    title={t('admin.configOnline.title')}
                    description={t('admin.configOnline.desc')}
                  >
                    <ConfigOnlineAdminBlock onFlash={flash} />
                  </AdminSection>

                  {/* 7. Config Export / Import */}
                  <AdminSection
                    id="configTransfer"
                    title={t('admin.configTransfer.title')}
                    description={t('admin.configTransfer.desc')}
                  >
                    <ConfigTransferAdminBlock onFlash={flash} />
                  </AdminSection>
                </AdminGroup>
              </div>
          )}
        </div>
        </AdminSectionsProvider>
      </div>
    </div>
  );
}
