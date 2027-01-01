import { BtnIcon } from '../BtnIcon';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { WalletPayBox } from '../common/WalletPayBox';
import {
  DEFAULT_BASE_BUILDINGS,
  getBuildingDisplayName,
} from '../../data/baseBuildings';
import {
  type BuildingCheckReason,
  canBuild,
  getBaseBuildCrews,
  getStaffUsage,
  getUsedBuildSlots,
} from '../../engine/baseBuildingsEngine';
import type { BaseEconomyPayer } from '../../engine/baseEconomy';
import { getGovernmentStatus } from '../../engine/baseGovernment';
import { getBaseJobsView } from '../../engine/baseJobs';
import {
  sanitizeAutoBuildConfig,
  sanitizeAutoBuildPolicyConfig,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import {
  formatMkLabel,
  getBaseLevel,
  getBaseMk,
} from '../../engine/baseTypes';
import { getBaseBuildSlots } from '../../engine/capitalScale';
import { canSeeIntel, getEnemyIntelLevel } from '../../engine/enemyFaction';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import type {
  AdminConfig,
  BaseGovPolicyId,
  BaseLifeBuildingDef,
  BaseLifeBuildingEffects,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { getActiveBaseFirepowerSkills } from '../../utils/baseCombatSkillsView';
import { BuildingCard, renderBuildingIcon } from './BuildingCard';
import { CruiseMissileCard } from './CruiseMissileCard';

export interface BaseBuildingsTabProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
}

interface ActionFeedback {
  ok: boolean;
  text: string;
}

const HIDDEN_DIALOG_REASONS = new Set<BuildingCheckReason>([
  'tier_too_low',
  'capital_only',
  'not_for_capital',
  'max_level',
  'unknown_building',
]);

type BuildingCategoryFilter =
  | 'all'
  | 'core'
  | 'economy'
  | 'welfare'
  | 'military'
  | 'logistics'
  | 'capital';

const CATEGORY_FILTERS: readonly BuildingCategoryFilter[] = [
  'all',
  'core',
  'economy',
  'welfare',
  'military',
  'logistics',
  'capital',
];

function matchesBuildingCategory(
  def: BaseLifeBuildingDef | undefined,
  category: BuildingCategoryFilter
): boolean {
  if (category === 'all') return true;
  if (!def) return false;
  if (category === 'capital') return def.capitalOnly === true;
  return def.category === category;
}

interface PendingWpConfirm {
  buildingId: string;
  payer: BaseEconomyPayer;
  shortfall: number;
  name: string;
  fromDialog: boolean;
}

function signedVal(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

const EFFECT_KEY_ORDER: readonly (keyof BaseLifeBuildingEffects)[] = [
  'popCapPct',
  'repairFeePct',
  'repairDays',
  'repairDaysMinus',
  'supplyDecayPct',
  'tierUp',
  'supportBarracks',
  'supportSlots',
  'spareGearSlots',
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
];

function formatBuildingEffectLine(
  effect: BaseLifeBuildingEffects | undefined,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
  buildingId?: string
): string {
  if (!effect) {
    if (buildingId === 'mo_rong') {
      return t('baseScreen.buildings.desc.mo_rong');
    }
    return '—';
  }
  const parts: string[] = [];
  for (const key of EFFECT_KEY_ORDER) {
    const val = effect[key];
    if (typeof val !== 'number' || !Number.isFinite(val) || val === 0) continue;
    if (key === 'repairDaysMinus') {
      parts.push(
        t('baseScreen.buildings.eff.repairDays', {
          val: signedVal(-Math.abs(val)),
        })
      );
      continue;
    }
    const i18nKey = `baseScreen.buildings.eff.${key}` as TranslationKey;
    parts.push(t(i18nKey, { val: signedVal(val) }));
  }
  if (parts.length > 0) return parts.join(' · ');
  if (buildingId === 'mo_rong') {
    return t('baseScreen.buildings.desc.mo_rong');
  }
  return '—';
}

function getBuildDialogDescription(
  def: BaseLifeBuildingDef,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  switch (def.id) {
    case 'mo_rong':
      return t('baseScreen.buildings.desc.mo_rong');
    case 'doanh_trai':
      return t('baseScreen.buildings.desc.doanh_trai');
    case 'ben_gear_du_phong':
      return t('baseScreen.buildings.desc.ben_gear_du_phong');
    default:
      return formatBuildingEffectLine(def.effectsByLevel[0], t, def.id);
  }
}

function mapBuildingReason(
  reason: BuildingCheckReason | undefined,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string,
  requiredMk?: number
): string {
  switch (reason) {
    case 'switch_off':
      return t('baseScreen.buildings.reasonSwitchOff');
    case 'no_slot':
      return t('baseScreen.buildings.reasonNoSlot');
    case 'build_in_progress':
      return t('baseScreen.buildings.reasonOneAtATime');
    case 'crews_busy':
      return t('baseScreen.buildings.reasonCrewsBusy');
    case 'not_enough_money':
      return t('baseScreen.buildings.reasonMoney');
    case 'not_enough_nm':
      return t('baseScreen.buildings.reasonNm');
    case 'not_enough_wp':
      return t('baseScreen.buildings.reasonWp');
    case 'tier_too_low':
      return t('baseScreen.buildings.reasonTier');
    case 'mk_too_low':
      return t('baseScreen.buildings.reasonMkTooLow', {
        mk: formatMkLabel(requiredMk ?? 1),
      });
    case 'capital_only':
      return t('baseScreen.buildings.reasonCapitalOnly');
    case 'not_for_capital':
      return t('baseScreen.buildings.reasonNotForCapital');
    case 'faction_only':
      return t('baseScreen.buildings.reasonFactionOnly');
    case 'deploy_only':
      return t('baseScreen.buildings.reasonDeployOnly');
    case 'max_level':
      return t('baseScreen.buildings.reasonMaxLevel');
    case 'unknown_building':
    default:
      return t('baseScreen.buildings.reasonUnknown');
  }
}

function estimateTotalBuildDays(life: BaseLifeState, cfg: BaseLifeConfig): number {
  const baseDays = Math.max(1, Math.round(cfg.buildings.baseBuildDays));
  const discountFirstN = Math.max(0, Math.floor(cfg.buildings.discountFirstN));
  const priorStarts = Math.max(0, Math.floor((life.buildsStarted ?? 1) - 1));
  if (priorStarts < discountFirstN) {
    return Math.max(1, Math.round(baseDays * (cfg.buildings.discountPct / 100)));
  }
  return baseDays;
}

export function BaseBuildingsTab({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
}: BaseBuildingsTabProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const startBuild = useGameStore((s) => s.startBuild);
  const cancelBuild = useGameStore((s) => s.cancelBuild);
  const setBaseAutoBuild = useGameStore((s) => s.setBaseAutoBuild);
  const setBasePolicy = useGameStore((s) => s.setBasePolicy);
  const pinBaseBuild = useGameStore((s) => s.pinBaseBuild);
  const launchCruiseMissile = useGameStore((s) => s.launchCruiseMissile);

  const [buildDialogOpen, setBuildDialogOpen] = useState(false);
  const [resultMsg, setResultMsg] = useState<ActionFeedback | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] =
    useState<BuildingCategoryFilter>('all');
  const [pendingWpConfirm, setPendingWpConfirm] =
    useState<PendingWpConfirm | null>(null);

  useEffect(() => {
    setBuildDialogOpen(false);
    setResultMsg(null);
    setDialogError(null);
    setCategoryFilter('all');
    setPendingWpConfirm(null);
  }, [sector.id]);

  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig.baseLife);

  // ITEM 3: switches.buildings OFF -> one line, no buttons
  if (!baseLifeCfg.switches.buildings) {
    return (
      <div
        data-testid="base-buildings-tab"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 min-w-0"
      >
        <p
          data-testid="buildings-switch-off-msg"
          className="text-sm text-slate-300"
        >
          {t('baseScreen.buildings.switchOff')}
        </p>
      </div>
    );
  }

  const isEnemy = baseState.faction === 'hostile';
  const intelLevel = getEnemyIntelLevel(pilot, sector.id);
  if (isEnemy && !canSeeIntel('baseBuildings', intelLevel, adminConfig)) {
    return (
      <div
        data-testid="base-buildings-tab"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 min-w-0"
      >
        <p
          data-testid="buildings-enemy-intel-locked"
          className="text-sm text-slate-300 break-words"
        >
          {t('baseScreen.buildings.enemyIntelLocked')}
        </p>
      </div>
    );
  }

  const catalog: readonly BaseLifeBuildingDef[] =
    baseLifeCfg.buildings.catalog.length > 0
      ? baseLifeCfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const catalogMap = new Map<string, BaseLifeBuildingDef>(
    catalog.map((def) => [def.id, def])
  );

  const staffUsage = getStaffUsage(life, baseLifeCfg, sector.baseType);
  const totalSlots = getBaseBuildSlots(life, sector.baseType, baseLifeCfg);

  const isAllied = baseState.faction === 'allied';
  const nationWpAvailable = isAllied
    ? Math.max(0, Math.floor(pilot.nationWp ?? 0))
    : isEnemy
      ? Math.max(0, Math.floor(pilot.enemyFaction?.fundWp ?? 0))
      : 0;
  const commanderWp = Math.max(0, Math.floor(pilot.warPoints ?? 0));
  const baseLevel = getBaseLevel(life);
  const baseMkLabel = formatMkLabel(getBaseMk(life));
  const jobsView = getBaseJobsView(life, sector.baseType, baseLifeCfg, {
    baseTypesCfg: adminConfig.baseTypes,
    baseTypeVariant: sector.baseTypeVariant,
    happiness: life.happiness,
  });

  const govStatus = isAllied
    ? getGovernmentStatus(
        pilot,
        sector.id,
        baseLifeCfg,
        adminConfig.nationBuffs,
        {
          worldTimeCfg: adminConfig.worldTime,
          nationCfg: adminConfig.nation,
          baseSiegeCfg: adminConfig.baseSiege,
        }
      )
    : null;
  const abCfg = sanitizeAutoBuildConfig(baseLifeCfg.autoBuild);
  const policyCfg = sanitizeAutoBuildPolicyConfig(abCfg?.policy);
  const POLICY_BUTTONS: readonly BaseGovPolicyId[] = [
    'phat_trien',
    'quoc_phong',
    'tiet_kiem',
    'khan_cap',
  ];

  const recentAutoLogs = isAllied
    ? (pilot.worldNews ?? [])
        .filter(
          (n) =>
            n.sectorId === sector.id &&
            n.params?.type === 'auto_build'
        )
        .slice(-3)
        .reverse()
    : [];

  const slottedBuildings = life.buildings
    .filter(
      (b) => b.level > 0 || (b.doneDay !== null && b.doneDay !== undefined)
    )
    .sort((a, b) => {
      const aRun = a.doneDay !== null && a.doneDay !== undefined ? 0 : 1;
      const bRun = b.doneDay !== null && b.doneDay !== undefined ? 0 : 1;
      if (aRun !== bRun) return aRun - bRun;
      if (aRun === 0) return (a.doneDay ?? 0) - (b.doneDay ?? 0);
      return 0;
    });
  const filteredBuildings = slottedBuildings.filter((b) =>
    matchesBuildingCategory(catalogMap.get(b.id), categoryFilter)
  );
  const usedSlots = getUsedBuildSlots(life);
  const emptySlots = Math.max(0, totalSlots - usedSlots);
  const runningCount = life.buildings.filter(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  ).length;
  const crewsTotal = govStatus
    ? govStatus.crewsTotal
    : getBaseBuildCrews(life, sector.baseType, baseLifeCfg);

  const rawWorldDay = pilot.worldClock?.worldDay ?? 0;
  const floorWorldDay = Math.max(0, Math.floor(rawWorldDay));

  const getBuildingName = (
    def: BaseLifeBuildingDef | undefined,
    id: string,
    level = 1
  ) =>
    def
      ? lang === 'en'
        ? def.nameEn
        : getBuildingDisplayName(def, Math.max(1, level))
      : id;

  const tryStartManualBuild = (
    buildingId: string,
    payer: BaseEconomyPayer,
    fromDialog: boolean
  ) => {
    const def = catalogMap.get(buildingId);
    const existing = life.buildings.find((b) => b.id === buildingId);
    const bName = getBuildingName(def, buildingId, existing?.level ?? 1);
    const res = startBuild(sector.id, buildingId, payer);
    if (res.ok) {
      if (fromDialog) {
        setDialogError(null);
        setBuildDialogOpen(false);
      }
      setResultMsg({
        ok: true,
        text: t('baseScreen.buildings.resultStarted', { name: bName }),
      });
      return;
    }
    if (
      isAllied &&
      res.reason === 'not_enough_wp' &&
      typeof res.wpShortfall === 'number' &&
      res.wpShortfall > 0
    ) {
      if (commanderWp >= res.wpShortfall) {
        setPendingWpConfirm({
          buildingId,
          payer,
          shortfall: res.wpShortfall,
          name: bName,
          fromDialog,
        });
        return;
      }
      const errText = t('baseScreen.buildings.reasonWpCommanderNotEnough', {
        wp: res.wpShortfall.toLocaleString(locale),
        balance: commanderWp.toLocaleString(locale),
      });
      if (fromDialog) setDialogError(errText);
      setResultMsg({ ok: false, text: errText });
      return;
    }
    const errText = mapBuildingReason(res.reason, t, res.requiredMk);
    if (fromDialog) setDialogError(errText);
    setResultMsg({ ok: false, text: errText });
  };

  const handleConfirmCommanderWp = () => {
    if (!pendingWpConfirm) return;
    const { buildingId, payer, name, fromDialog } = pendingWpConfirm;
    const res = startBuild(sector.id, buildingId, payer, {
      useCommanderWp: true,
    });
    setPendingWpConfirm(null);
    if (res.ok) {
      if (fromDialog) {
        setDialogError(null);
        setBuildDialogOpen(false);
      }
      setResultMsg({
        ok: true,
        text: t('baseScreen.buildings.resultStarted', { name }),
      });
    } else {
      const errText =
        res.reason === 'not_enough_wp' &&
        typeof res.wpShortfall === 'number' &&
        res.wpShortfall > 0
          ? t('baseScreen.buildings.reasonWpCommanderNotEnough', {
              wp: res.wpShortfall.toLocaleString(locale),
              balance: commanderWp.toLocaleString(locale),
            })
          : mapBuildingReason(res.reason, t, res.requiredMk);
      if (fromDialog) setDialogError(errText);
      setResultMsg({ ok: false, text: errText });
    }
  };

  const handleUpgrade = (buildingId: string) => {
    if (isEnemy) return;
    tryStartManualBuild(buildingId, 'base', false);
  };

  const handleCancel = (buildingId: string) => {
    if (isEnemy) return;
    const def = catalogMap.get(buildingId);
    const existing = life.buildings.find((b) => b.id === buildingId);
    const res = cancelBuild(sector.id, buildingId);
    if (res.ok) {
      setResultMsg({
        ok: true,
        text: t('baseScreen.buildings.resultCancelled', {
          name: getBuildingName(def, buildingId, existing?.level ?? 1),
        }),
      });
    } else {
      setResultMsg({
        ok: false,
        text: mapBuildingReason(res.reason, t, res.requiredMk),
      });
    }
  };

  const handleDialogBuild = (buildingId: string, payer: BaseEconomyPayer) => {
    if (isEnemy) return;
    tryStartManualBuild(buildingId, payer, true);
  };

  // Catalog entries shown in the "+ Xây" dialog
  const dialogEntries = catalog
    .map((def) => {
      const existing = life.buildings.find((b) => b.id === def.id);
      if (
        existing &&
        (existing.level > 0 ||
          (existing.doneDay !== null && existing.doneDay !== undefined))
      ) {
        return null;
      }
      const baseCheck = canBuild(life, def.id, baseLifeCfg, floorWorldDay, {
        baseType: sector.baseType,
        faction: baseState.faction,
        payer: 'base',
        commanderCredits: pilot.credits,
        nationWp: nationWpAvailable,
        ...(typeof life.nmStock === 'number' ? { nmStock: life.nmStock } : {}),
        nationBuffsCfg: adminConfig.nationBuffs,
      });
      if (
        !baseCheck.ok &&
        baseCheck.reason &&
        HIDDEN_DIALOG_REASONS.has(baseCheck.reason)
      ) {
        return null;
      }
      const cmdCheck = canBuild(life, def.id, baseLifeCfg, floorWorldDay, {
        baseType: sector.baseType,
        faction: baseState.faction,
        payer: 'commander',
        commanderCredits: pilot.credits,
        nationWp: nationWpAvailable,
        ...(typeof life.nmStock === 'number' ? { nmStock: life.nmStock } : {}),
        nationBuffsCfg: adminConfig.nationBuffs,
      });
      return { def, baseCheck, cmdCheck };
    })
    .filter(
      (
        entry
      ): entry is {
        def: BaseLifeBuildingDef;
        baseCheck: ReturnType<typeof canBuild>;
        cmdCheck: ReturnType<typeof canBuild>;
      } => entry !== null
    );

  return (
    <div data-testid="base-buildings-tab" className="space-y-4 min-w-0">
      {/* Top header: slots, running n/crews, base level, MK, staff & government policy box */}
      <div className="rounded-lg border border-slate-800 bg-[#0D1320] px-3.5 sm:px-4 py-3 space-y-2.5 min-w-0">
        <div
          data-testid="buildings-header-stats"
          className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span
              data-testid="buildings-base-level-mk"
              className="font-mono-nums text-slate-100 font-semibold break-words"
            >
              {t('baseScreen.buildings.headerBaseLevel', {
                level: baseLevel.toLocaleString(locale),
                mk: baseMkLabel,
              })}
            </span>
            <span
              data-testid="buildings-running-line"
              className="font-mono-nums text-amber-200 font-medium shrink-0"
            >
              {t('baseScreen.buildings.headerRunning', {
                busy: runningCount.toLocaleString(locale),
                total: crewsTotal.toLocaleString(locale),
              })}
            </span>
            {isEnemy && (
              <span
                data-testid="buildings-enemy-readonly-badge"
                className="rounded border border-rose-500/50 bg-rose-500/10 px-2 py-0.5 text-[11px] font-semibold text-rose-200 shrink-0"
              >
                {t('baseScreen.buildings.enemyReadOnlyBadge')}
              </span>
            )}
          </div>
          <span
            data-testid="buildings-slots-line"
            className="font-mono-nums text-teal-300 font-semibold shrink-0"
          >
            {t('baseScreen.buildings.slotsLine', {
              used: usedSlots.toLocaleString(locale),
              total: totalSlots.toLocaleString(locale),
            })}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
          <span
            data-testid="buildings-staff-line"
            className="font-mono-nums text-slate-200 font-medium break-words"
          >
            {t('baseScreen.buildings.staffLine', {
              needed: staffUsage.needed.toLocaleString(locale),
              available: staffUsage.available.toLocaleString(locale),
            })}
          </span>
        </div>

        {isAllied && govStatus && (
          <div
            data-testid="buildings-policy-box"
            className="pt-2 border-t border-slate-800/80 space-y-2.5 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
              <span
                data-testid="buildings-crews-line"
                className="font-mono-nums text-slate-200 font-medium break-words"
              >
                {t('baseScreen.buildings.crewsLine', {
                  busy: govStatus.crewsBusy.toLocaleString(locale),
                  total: govStatus.crewsTotal.toLocaleString(locale),
                })}
              </span>
              <span
                data-testid="buildings-fund-reserve-line"
                className="font-mono-nums text-amber-200 font-medium break-words"
              >
                {t('baseScreen.buildings.fundReserveLine', {
                  fund: Math.round(life.fund).toLocaleString(locale),
                  reserve: Math.round(govStatus.reserve).toLocaleString(locale),
                })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                role="switch"
                aria-checked={govStatus.on}
                data-testid="buildings-autobuild-switch"
                onClick={() => setBaseAutoBuild(sector.id, !govStatus.on)}
                className={`min-h-[44px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 min-w-0 break-words ${
                  govStatus.on
                    ? 'border-teal-500/60 bg-teal-500/15 text-teal-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              ><BtnIcon n="auto" />
                <span>{t('baseScreen.buildings.autoBuildLabel')}:</span>
                <span>
                  {t(
                    govStatus.on
                      ? 'baseScreen.buildings.autoBuildOn'
                      : 'baseScreen.buildings.autoBuildOff'
                  )}
                </span>
              </button>
            </div>

            <div
              data-testid="buildings-policy-buttons"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2 min-w-0"
            >
              {POLICY_BUTTONS.map((pid) => {
                const isRunning = govStatus.policy === pid;
                const pName = t(`govPolicy.name.${pid}` as TranslationKey);
                return (
                  <button
                    key={pid}
                    type="button"
                    data-testid={`buildings-policy-btn-${pid}`}
                    aria-pressed={isRunning}
                    onClick={() => setBasePolicy(sector.id, pid)}
                    className={`min-h-[44px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer flex flex-col items-center justify-center leading-tight min-w-0 break-words ${
                      isRunning
                        ? pid === 'khan_cap'
                          ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                          : 'border-teal-400 bg-teal-500/20 text-teal-100'
                        : 'border-slate-700 bg-slate-900/70 hover:bg-slate-800/80 text-slate-300'
                    }`}
                  >
                    <span>{pName}</span>
                    {isRunning && (
                      <span className="text-[10px] font-medium opacity-90">
                        {t('baseScreen.buildings.policyRunningTag')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1 text-xs min-w-0">
              <p
                data-testid="buildings-policy-current"
                className="font-semibold text-slate-100 break-words"
              >
                {t('baseScreen.buildings.policyCurrent', {
                  policy: t(`govPolicy.name.${govStatus.policy}` as TranslationKey),
                })}
              </p>
              {(() => {
                const rows: { dir: 'up' | 'down'; text: string }[] =
                  govStatus.policy === 'phat_trien'
                    ? [
                        { dir: 'up', text: t('baseScreen.buildings.effect.phat_trien.1') },
                        {
                          dir: 'up',
                          text: t('baseScreen.buildings.effect.phat_trien.2', {
                            upkeep: abCfg.reserveUpkeepMonths,
                            deficit: abCfg.reserveDeficitMonths,
                          }),
                        },
                      ]
                    : govStatus.policy === 'quoc_phong'
                      ? [
                          { dir: 'up', text: t('baseScreen.buildings.effect.quoc_phong.1') },
                          { dir: 'up', text: t('baseScreen.buildings.effect.quoc_phong.2') },
                        ]
                      : govStatus.policy === 'tiet_kiem'
                        ? [
                            { dir: 'down', text: t('baseScreen.buildings.effect.tiet_kiem.1') },
                            { dir: 'up', text: t('baseScreen.buildings.effect.tiet_kiem.2') },
                          ]
                        : [
                            { dir: 'down', text: t('baseScreen.buildings.effect.khan_cap.1') },
                            {
                              dir: 'down',
                              text: t('baseScreen.buildings.effect.khan_cap.2', {
                                months: policyCfg.emergencyReserveMonths,
                              }),
                            },
                          ];
                return (
                  <ul className="space-y-0.5 text-slate-300 min-w-0">
                    {rows.map((row, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-1.5 min-w-0 break-words"
                      >
                        {row.dir === 'up' ? (
                          <ArrowUp
                            className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-300"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowDown
                            className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-300"
                            aria-hidden="true"
                          />
                        )}
                        <span className="min-w-0 break-words">
                          <span className="font-semibold">
                            {t(
                              row.dir === 'up'
                                ? 'baseScreen.buildings.effectUp'
                                : 'baseScreen.buildings.effectDown'
                            )}
                          </span>
                          {': '}
                          {row.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </div>

            {(govStatus.source === 'emergency' ||
              (govStatus.policyChangedBy === 'government' &&
                govStatus.policyChangedReason)) && (
              <div
                data-testid="buildings-emergency-banner"
                className="rounded-lg border border-rose-500/50 bg-rose-500/10 p-2.5 space-y-1 text-xs min-w-0 break-words"
              >
                <p className="font-semibold text-rose-200 flex items-start gap-1.5 min-w-0 break-words">
                  <AlertTriangle
                    className="w-3.5 h-3.5 mt-0.5 shrink-0 text-rose-300"
                    aria-hidden="true"
                  />
                  <span>
                    {t('baseScreen.buildings.emergencyBannerTitle', {
                      policy: t(`govPolicy.name.${govStatus.policy}` as TranslationKey),
                      reason: t(
                        `govPolicy.reason.${govStatus.policyChangedReason ?? 'attack'}` as TranslationKey
                      ),
                    })}
                  </span>
                </p>
                <p className="text-rose-100/90 break-words">
                  {t('baseScreen.buildings.emergencyBannerDetail', {
                    policy: t(`govPolicy.name.${govStatus.policy}` as TranslationKey),
                  })}
                </p>
              </div>
            )}

            <p
              data-testid="buildings-next-line"
              className="text-xs font-mono-nums text-slate-300 break-words"
            >
              {govStatus.next
                ? t('baseScreen.buildings.nextBuildLine', {
                    name: getBuildingName(
                      catalogMap.get(govStatus.next.buildingId),
                      govStatus.next.buildingId
                    ),
                    level: govStatus.next.level,
                    cost: Math.round(govStatus.next.cost).toLocaleString(locale),
                  })
                : govStatus.waitReason === 'money'
                  ? t('baseScreen.buildings.nextWaitMoney')
                  : govStatus.waitReason === 'crews'
                    ? t('baseScreen.buildings.nextWaitCrews')
                    : govStatus.waitReason === 'off'
                      ? t('baseScreen.buildings.nextWaitOff')
                      : t('baseScreen.buildings.nextWaitNothing')}
            </p>

            {recentAutoLogs.length > 0 && (
              <div
                data-testid="buildings-recent-auto-logs"
                className="pt-1.5 border-t border-slate-800/70 space-y-1 min-w-0"
              >
                <p className="text-[11px] font-semibold text-slate-400">
                  {t('baseScreen.buildings.recentAutoLogsTitle')}
                </p>
                <ul className="space-y-0.5 text-xs text-slate-300 min-w-0">
                  {recentAutoLogs.map((entry, idx) => (
                    <li key={`${entry.day}-${idx}`} className="break-words">
                      {formatWorldNewsEntry(entry, {
                        lang,
                        t,
                        bands: baseLifeCfg.security.bands,
                      })}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {resultMsg && (
          <p
            data-testid="buildings-action-result"
            className={`text-xs font-medium ${
              resultMsg.ok ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {resultMsg.text}
          </p>
        )}
      </div>

      {/* P2K PART D: Base firepower summary ("Hỏa lực căn cứ (N kỹ năng)") */}
      {(() => {
        const firepower = getActiveBaseFirepowerSkills(
          baseState,
          sector.baseType,
          adminConfig.baseCombatSkills,
          lang
        );
        return (
          <div
            data-testid="base-firepower-block"
            className="rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 sm:p-4 space-y-2 min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <h3
                data-testid="base-firepower-title"
                className="text-sm font-bold text-slate-100 break-words"
              >
                {t('baseScreen.firepower.title', {
                  count: firepower.items.length,
                })}
              </h3>
              {firepower.typeMult !== 1 && (
                <span className="rounded border border-cyan-500/50 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-mono-nums font-semibold text-cyan-200 shrink-0">
                  {t('baseScreen.firepower.typeMult', {
                    mult: firepower.typeMult,
                  })}
                </span>
              )}
            </div>
            {firepower.items.length === 0 ? (
              <p className="text-xs text-slate-400 break-words">
                {t('baseScreen.firepower.empty')}
              </p>
            ) : (
              <ul
                data-testid="base-firepower-list"
                className="space-y-1 text-xs text-cyan-100/95 min-w-0"
              >
                {firepower.items.map((item) => (
                  <li key={item.id} className="break-words">
                    <span className="font-semibold text-cyan-200">
                      [{item.name}]
                    </span>{' '}
                    <span>{item.effectText}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })()}

      {/* P2K PART D: Cruise missile launch card when ten_lua_hanh_trinh is built */}
      <CruiseMissileCard
        pilot={pilot}
        sectorId={sector.id}
        baseState={baseState}
        worldDay={floorWorldDay}
        adminConfig={adminConfig}
        readOnly={isEnemy}
        lang={lang}
        locale={locale}
        t={t}
        onLaunch={launchCruiseMissile}
      />

      {/* Category filter chips */}
      <div
        data-testid="buildings-category-chips"
        className="flex flex-wrap gap-2 min-w-0"
      >
        {CATEGORY_FILTERS.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              data-testid={`buildings-chip-${cat}`}
              aria-pressed={active}
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[44px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                active
                  ? 'border-teal-400 bg-teal-500/20 text-teal-100'
                  : 'border-slate-700 bg-[#0D1320] hover:bg-slate-800/80 text-slate-300'
              }`}
            >
              {t(`baseScreen.buildings.cat.${cat}` as TranslationKey)}
            </button>
          );
        })}
      </div>

      {/* Slot cards grid: 1 col phone, 2-3 cols PC */}
      <div
        data-testid="buildings-slots-grid"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0"
      >
        {filteredBuildings.length === 0 &&
          (isEnemy || categoryFilter !== 'all' || emptySlots <= 0) && (
            <p
              data-testid="buildings-category-empty"
              className="col-span-full text-xs text-slate-400 py-3"
            >
              {t('baseScreen.buildings.catEmpty')}
            </p>
          )}

        {filteredBuildings.map((inst) => {
          const def = catalogMap.get(inst.id);
          const perLevelStaff = Math.max(
            0,
            def?.staffPerLevel ?? baseLifeCfg.buildings.staffPerLevel ?? 0
          );
          const cardNeededStaff = Math.round(perLevelStaff * inst.level);
          const cardAllocatedStaff = Math.round(
            cardNeededStaff * staffUsage.share
          );
          const upgradeCheck = canBuild(
            life,
            inst.id,
            baseLifeCfg,
            floorWorldDay,
            {
              baseType: sector.baseType,
              faction: baseState.faction,
              payer: 'base',
              commanderCredits: pilot.credits,
              nationWp: nationWpAvailable,
              ...(typeof life.nmStock === 'number'
                ? { nmStock: life.nmStock }
                : {}),
              nationBuffsCfg: adminConfig.nationBuffs,
            }
          );

          return (
            <BuildingCard
              key={inst.id}
              buildingId={inst.id}
              def={def}
              inst={inst}
              check={upgradeCheck}
              jobAlloc={jobsView.byBuildingId[inst.id]}
              fallbackStaffAllocated={cardAllocatedStaff}
              fallbackStaffNeeded={cardNeededStaff}
              rawWorldDay={rawWorldDay}
              estimatedTotalDays={estimateTotalBuildDays(life, baseLifeCfg)}
              isAllied={isAllied}
              isPinned={life.gov?.pinned === inst.id}
              readOnly={isEnemy}
              commanderWp={commanderWp}
              baseType={sector.baseType}
              baseCombatSkillsCfg={adminConfig.baseCombatSkills}
              lang={lang}
              locale={locale}
              t={t}
              reasonText={
                !upgradeCheck.ok && upgradeCheck.reason !== 'max_level'
                  ? mapBuildingReason(
                      upgradeCheck.reason,
                      t,
                      upgradeCheck.requiredMk
                    )
                  : null
              }
              onAction={handleUpgrade}
              onCancel={handleCancel}
              onPin={(id) => pinBaseBuild(sector.id, id)}
            />
          );
        })}

        {!isEnemy && categoryFilter === 'all' && emptySlots > 0 && (
          <div
            data-testid="building-empty-slots-card"
            role="button"
            tabIndex={0}
            onClick={() => {
              setDialogError(null);
              setBuildDialogOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setDialogError(null);
                setBuildDialogOpen(true);
              }
            }}
            className="rounded-lg border border-dashed border-slate-700/80 bg-[#090E18] hover:border-teal-500/50 p-4 flex flex-col items-center justify-center gap-2.5 min-h-[140px] min-w-0 cursor-pointer"
          >
            <span
              data-testid="building-empty-slots-text"
              className="text-xs text-slate-300 font-medium font-mono-nums text-center break-words"
            >
              {t('baseScreen.buildings.emptySlotsCardTitle', {
                count: emptySlots.toLocaleString(locale),
              })}
            </span>
            <button data-tone="grow"
              type="button"
              data-testid={`building-empty-add-btn-${usedSlots}`}
              onClick={(e) => {
                e.stopPropagation();
                setDialogError(null);
                setBuildDialogOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="build" gap />
              {t('baseScreen.buildings.emptyAddBtn')}
            </button>
          </div>
        )}
      </div>

      {/* "+ Xây" selection dialog */}
      {buildDialogOpen && (
        <div
          data-testid="buildings-build-dialog"
          role="dialog"
          aria-modal="true"
          aria-label={t('baseScreen.buildings.dialogTitle')}
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div className="w-full max-w-2xl rounded-lg border border-slate-700 bg-[#0D1320] p-4 space-y-3 min-w-0 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5 min-w-0">
              <h2 className="text-sm font-bold text-slate-100 truncate">
                {t('baseScreen.buildings.dialogTitle')}
              </h2>
              <button data-tone="quiet"
                type="button"
                data-testid="build-dialog-close-btn"
                onClick={() => setBuildDialogOpen(false)}
                className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t('baseScreen.buildings.dialogClose')}</span>
              </button>
            </div>

            {dialogError && (
              <p
                data-testid="build-dialog-error"
                className="text-xs font-medium text-amber-300"
              >
                {dialogError}
              </p>
            )}

            {dialogEntries.length === 0 ? (
              <p
                data-testid="build-dialog-empty"
                className="text-xs text-slate-400 py-4 text-center"
              >
                {t('baseScreen.buildings.dialogEmpty')}
              </p>
            ) : (
              <ul className="space-y-2.5 min-w-0">
                {dialogEntries.map(({ def, baseCheck, cmdCheck }) => {
                  const rowName = getBuildingName(def, def.id);
                  const rowEffect = getBuildDialogDescription(def, t);
                  const sharedBlocked =
                    !baseCheck.ok &&
                    baseCheck.reason !== 'not_enough_money' &&
                    !cmdCheck.ok &&
                    cmdCheck.reason !== 'not_enough_money';

                  const rowReason = sharedBlocked
                    ? mapBuildingReason(baseCheck.reason, t)
                    : !baseCheck.ok && !cmdCheck.ok
                      ? t('baseScreen.buildings.reasonMoney')
                      : !baseCheck.ok
                        ? baseCheck.reason === 'not_enough_money'
                          ? t('baseScreen.buildings.reasonMoneyBase')
                          : mapBuildingReason(baseCheck.reason, t)
                        : !cmdCheck.ok
                          ? cmdCheck.reason === 'not_enough_money'
                            ? t('baseScreen.buildings.reasonMoneyCmd')
                            : mapBuildingReason(cmdCheck.reason, t)
                          : null;

                  return (
                    <li
                      key={def.id}
                      data-testid={`build-dialog-row-${def.id}`}
                      className="rounded-lg border border-slate-800 bg-[#090E18] p-3 space-y-2 min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          {renderBuildingIcon(def.id)}
                          <span className="text-sm font-bold text-slate-100 truncate">
                            {rowName}
                          </span>
                        </div>
                        <span className="text-xs font-mono-nums text-amber-300 font-semibold shrink-0">
                          {t('baseScreen.buildings.rowCostDays', {
                            cost: baseCheck.cost.toLocaleString(locale),
                            days: baseCheck.days,
                          })}
                        </span>
                      </div>

                      <p
                        data-testid={`build-dialog-desc-${def.id}`}
                        className="text-xs text-slate-300 break-words"
                      >
                        {rowEffect}
                      </p>

                      <WalletPayBox
                        balance={pilot.credits}
                        cost={baseCheck.cost}
                        testId={`build-dialog-wallet-pay-${def.id}`}
                      />

                      <div className="flex flex-wrap gap-2 min-w-0">
                        <button data-tone="grow"
                          type="button"
                          data-testid={`build-dialog-base-btn-${def.id}`}
                          disabled={!baseCheck.ok}
                          onClick={() => handleDialogBuild(def.id, 'base')}
                          className="min-h-[44px] px-3 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                        ><BtnIcon n="build" gap />
                          {t('baseScreen.buildings.buildBaseBtn')}
                        </button>
                        <button data-tone="grow"
                          type="button"
                          data-testid={`build-dialog-cmd-btn-${def.id}`}
                          disabled={!cmdCheck.ok}
                          onClick={() => handleDialogBuild(def.id, 'commander')}
                          className="min-h-[44px] px-3 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-sky-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                        ><BtnIcon n="build" gap />
                          {t('baseScreen.buildings.buildCmdBtn')}
                        </button>
                      </div>

                      {rowReason && (
                        <p
                          data-testid={`build-dialog-row-reason-${def.id}`}
                          className="text-xs text-slate-400"
                        >
                          {rowReason}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
      {/* WP shortfall confirmation dialog */}
      {pendingWpConfirm && (
        <div
          data-testid="buildings-wp-confirm-dialog"
          role="dialog"
          aria-modal="true"
          aria-label={t('baseScreen.buildings.wpConfirmTitle')}
          className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-lg border border-amber-500/50 bg-[#0D1320] p-4 space-y-3 min-w-0">
            <h2 className="text-sm font-bold text-slate-100 break-words">
              {t('baseScreen.buildings.wpConfirmTitle')}
            </h2>
            <p
              data-testid="buildings-wp-confirm-message"
              className="text-sm text-amber-200 break-words"
            >
              {t('baseScreen.buildings.wpConfirmMessage', {
                wp: pendingWpConfirm.shortfall.toLocaleString(locale),
              })}
            </p>
            <p className="text-xs font-mono-nums text-slate-300 break-words">
              {t('baseScreen.buildings.wpConfirmBalance', {
                balance: commanderWp.toLocaleString(locale),
              })}
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button data-tone="quiet"
                type="button"
                data-testid="buildings-wp-confirm-cancel"
                onClick={() => setPendingWpConfirm(null)}
                className="min-h-[44px] px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('baseScreen.buildings.wpConfirmCancel')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="buildings-wp-confirm-yes"
                onClick={handleConfirmCommanderWp}
                className="min-h-[44px] px-4 rounded-lg border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="ok" gap />
                {t('baseScreen.buildings.wpConfirmYes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
