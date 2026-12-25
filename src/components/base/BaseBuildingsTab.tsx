import {
  AlertTriangle,
  Anchor,
  ArrowDown,
  ArrowUp,
  Building2,
  Home,
  Maximize2,
  Package,
  Shield,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { WalletPayBox } from '../common/WalletPayBox';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import {
  type BuildingCheckReason,
  canBuild,
  getStaffUsage,
  getUsedBuildSlots,
} from '../../engine/baseBuildingsEngine';
import type { BaseEconomyPayer } from '../../engine/baseEconomy';
import { getGovernmentStatus } from '../../engine/baseGovernment';
import {
  sanitizeAutoBuildConfig,
  sanitizeAutoBuildPolicyConfig,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { formatMkLabel } from '../../engine/baseTypes';
import { getBaseBuildSlots } from '../../engine/capitalScale';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { formatWorldNewsEntry } from '../../utils/worldNewsFormat';
import type {
  AdminConfig,
  BaseGovPolicyId,
  BaseLifeBuildingDef,
  BaseLifeBuildingEffects,
  BaseLifeBuildingState,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';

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

function renderBuildingIcon(id: string) {
  const cls = 'w-4 h-4 text-teal-300 shrink-0';
  switch (id) {
    case 'khu_dan_cu':
      return <Home className={cls} />;
    case 'ben_tau':
      return <Anchor className={cls} />;
    case 'kho_tiep_te':
      return <Package className={cls} />;
    case 'mo_rong':
      return <Maximize2 className={cls} />;
    case 'doanh_trai':
      return <Shield className={cls} />;
    default:
      return <Building2 className={cls} />;
  }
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

  const [buildDialogOpen, setBuildDialogOpen] = useState(false);
  const [resultMsg, setResultMsg] = useState<ActionFeedback | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  useEffect(() => {
    setBuildDialogOpen(false);
    setResultMsg(null);
    setDialogError(null);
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
  const usedSlots = getUsedBuildSlots(life);
  const emptySlots = Math.max(0, totalSlots - usedSlots);

  const rawWorldDay = pilot.worldClock?.worldDay ?? 0;
  const floorWorldDay = Math.max(0, Math.floor(rawWorldDay));

  const getBuildingName = (def: BaseLifeBuildingDef | undefined, id: string) =>
    def ? (lang === 'en' ? def.nameEn : def.nameVi) : id;

  const handleUpgrade = (buildingId: string) => {
    const def = catalogMap.get(buildingId);
    const res = startBuild(sector.id, buildingId, 'base');
    if (res.ok) {
      setResultMsg({
        ok: true,
        text: t('baseScreen.buildings.resultStarted', {
          name: getBuildingName(def, buildingId),
        }),
      });
    } else {
      setResultMsg({
        ok: false,
        text: mapBuildingReason(res.reason, t, res.requiredMk),
      });
    }
  };

  const handleCancel = (buildingId: string) => {
    const def = catalogMap.get(buildingId);
    const res = cancelBuild(sector.id, buildingId);
    if (res.ok) {
      setResultMsg({
        ok: true,
        text: t('baseScreen.buildings.resultCancelled', {
          name: getBuildingName(def, buildingId),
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
    const def = catalogMap.get(buildingId);
    const res = startBuild(sector.id, buildingId, payer);
    if (res.ok) {
      setDialogError(null);
      setResultMsg({
        ok: true,
        text: t('baseScreen.buildings.resultStarted', {
          name: getBuildingName(def, buildingId),
        }),
      });
      setBuildDialogOpen(false);
    } else {
      const errText = mapBuildingReason(res.reason, t, res.requiredMk);
      setDialogError(errText);
      setResultMsg({ ok: false, text: errText });
    }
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
        payer: 'base',
        commanderCredits: pilot.credits,
        nationBuffsCfg: adminConfig.nationBuffs,
      });
      if (!baseCheck.ok && baseCheck.reason && HIDDEN_DIALOG_REASONS.has(baseCheck.reason)) {
        return null;
      }
      const cmdCheck = canBuild(life, def.id, baseLifeCfg, floorWorldDay, {
        baseType: sector.baseType,
        payer: 'commander',
        commanderCredits: pilot.credits,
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
      {/* Top staff, slot & government policy box */}
      <div className="rounded-lg border border-slate-800 bg-[#0D1320] px-4 py-3 space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm min-w-0">
          <span
            data-testid="buildings-staff-line"
            className="font-mono-nums text-slate-200 font-medium break-words"
          >
            {t('baseScreen.buildings.staffLine', {
              needed: staffUsage.needed.toLocaleString(locale),
              available: staffUsage.available.toLocaleString(locale),
            })}
          </span>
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
              >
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

      {/* Slot cards grid: 1 col phone, 2-3 cols PC */}
      <div
        data-testid="buildings-slots-grid"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0"
      >
        {slottedBuildings.map((inst) => {

          const def = catalogMap.get(inst.id);
          const name = getBuildingName(def, inst.id);
          const maxLevel = def?.maxLevel ?? Math.max(1, inst.level);
          const isInProgress =
            inst.doneDay !== null && inst.doneDay !== undefined;

          // In-progress card
          if (isInProgress) {
            const doneDay = inst.doneDay as number;
            const remainingDays = Math.max(0, doneDay - rawWorldDay);
            const totalDays = Math.max(
              0.01,
              typeof inst.buildDays === 'number' &&
                Number.isFinite(inst.buildDays) &&
                inst.buildDays > 0
                ? inst.buildDays
                : estimateTotalBuildDays(life, baseLifeCfg)
            );
            const progressPct = Math.max(
              0,
              Math.min(
                100,
                Math.round(((totalDays - remainingDays) / totalDays) * 100)
              )
            );
            const durationText = formatWorldDuration(remainingDays, lang);

            return (
              <div
                key={inst.id}
                data-testid={`building-card-${inst.id}`}
                className="rounded-lg border border-amber-500/40 bg-[#0D1320] p-4 flex flex-col justify-between gap-3 min-w-0"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {renderBuildingIcon(inst.id)}
                      <h3 className="text-sm font-bold text-slate-100 truncate">
                        {name}
                      </h3>
                    </div>
                    <span className="text-xs font-mono-nums text-slate-400 shrink-0">
                      {t('baseScreen.buildings.levelBadge', {
                        level: inst.level,
                        max: maxLevel,
                      })}
                    </span>
                  </div>

                  <div className="space-y-1 min-w-0">
                    <p
                      data-testid={`building-progress-text-${inst.id}`}
                      className="text-xs text-amber-300 font-medium"
                    >
                      {t('baseScreen.buildings.inProgressText', {
                        duration: durationText,
                      })}
                    </p>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        data-testid={`building-progress-bar-${inst.id}`}
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid={`building-cancel-btn-${inst.id}`}
                  onClick={() => handleCancel(inst.id)}
                  className="min-h-[44px] w-full px-3 rounded-lg border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold cursor-pointer"
                >
                  {t('baseScreen.buildings.cancelBtn')}
                </button>
              </div>
            );
          }

          // Built card
          const perLevelStaff = Math.max(
            0,
            def?.staffPerLevel ?? baseLifeCfg.buildings.staffPerLevel ?? 0
          );
          const cardNeededStaff = Math.round(perLevelStaff * inst.level);
          const cardAllocatedStaff = Math.round(
            cardNeededStaff * staffUsage.share
          );
          const currentEffect =
            def && inst.level > 0
              ? def.effectsByLevel[
                  Math.min(inst.level, def.effectsByLevel.length) - 1
                ]
              : undefined;
          const effectLine = formatBuildingEffectLine(currentEffect, t, inst.id);

          const upgradeCheck = canBuild(
            life,
            inst.id,
            baseLifeCfg,
            floorWorldDay,
            {
              baseType: sector.baseType,
              payer: 'base',
              commanderCredits: pilot.credits,
              nationBuffsCfg: adminConfig.nationBuffs,
            }
          );
          const isMaxLevel =
            inst.level >= maxLevel || upgradeCheck.reason === 'max_level';

          return (
            <div
              key={inst.id}
              data-testid={`building-card-${inst.id}`}
              className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 flex flex-col justify-between gap-3 min-w-0"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    {renderBuildingIcon(inst.id)}
                    <h3 className="text-sm font-bold text-slate-100 truncate">
                      {name}
                    </h3>
                    {inst.prebuilt && (
                      <span
                        data-testid={`building-prebuilt-tag-${inst.id}`}
                        className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 shrink-0"
                      >
                        {t('baseScreen.buildings.prebuiltTag')}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono-nums text-teal-300 font-semibold shrink-0">
                    {t('baseScreen.buildings.levelBadge', {
                      level: inst.level,
                      max: maxLevel,
                    })}
                  </span>
                </div>

                <p className="text-xs font-mono-nums text-slate-400">
                  {t('baseScreen.buildings.cardStaff', {
                    allocated: cardAllocatedStaff.toLocaleString(locale),
                    needed: cardNeededStaff.toLocaleString(locale),
                  })}
                </p>

                <p className="text-xs text-slate-200 break-words">{effectLine}</p>
              </div>

              <div className="space-y-1.5 min-w-0">
                {isAllied && life.gov?.pinned === inst.id && (
                  <span
                    data-testid={`building-pinned-badge-${inst.id}`}
                    className="inline-block rounded border border-amber-400/60 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                  >
                    {t('baseScreen.buildings.pinnedBadge')}
                  </span>
                )}
                <div className="flex flex-wrap gap-2 min-w-0">
                  <button
                    type="button"
                    data-testid={`building-upgrade-btn-${inst.id}`}
                    disabled={!upgradeCheck.ok}
                    onClick={() => handleUpgrade(inst.id)}
                    className="min-h-[44px] flex-1 min-w-[140px] px-3 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                  >
                    {isMaxLevel
                      ? t('baseScreen.buildings.maxLevelBtn')
                      : t('baseScreen.buildings.upgradeBtn', {
                          cost: upgradeCheck.cost.toLocaleString(locale),
                          days: upgradeCheck.days,
                        })}
                  </button>
                  {isAllied &&
                    (life.gov?.pinned === inst.id ? (
                      <button
                        type="button"
                        data-testid={`building-unpin-btn-${inst.id}`}
                        onClick={() => pinBaseBuild(sector.id, null)}
                        className="min-h-[44px] px-3 rounded-lg border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer shrink-0"
                      >
                        {t('baseScreen.buildings.unpinBtn')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid={`building-pin-btn-${inst.id}`}
                        onClick={() => pinBaseBuild(sector.id, inst.id)}
                        className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer shrink-0"
                      >
                        {t('baseScreen.buildings.pinBtn')}
                      </button>
                    ))}
                </div>
                {!upgradeCheck.ok && !isMaxLevel && (
                  <p
                    data-testid={`building-upgrade-reason-${inst.id}`}
                    className="text-xs text-slate-400"
                  >
                    {mapBuildingReason(upgradeCheck.reason, t, upgradeCheck.requiredMk)}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {emptySlots > 0 && (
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
            <button
              type="button"
              data-testid={`building-empty-add-btn-${usedSlots}`}
              onClick={(e) => {
                e.stopPropagation();
                setDialogError(null);
                setBuildDialogOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 text-xs font-semibold cursor-pointer"
            >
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
              <button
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
                        <button
                          type="button"
                          data-testid={`build-dialog-base-btn-${def.id}`}
                          disabled={!baseCheck.ok}
                          onClick={() => handleDialogBuild(def.id, 'base')}
                          className="min-h-[44px] px-3 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-teal-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                        >
                          {t('baseScreen.buildings.buildBaseBtn')}
                        </button>
                        <button
                          type="button"
                          data-testid={`build-dialog-cmd-btn-${def.id}`}
                          disabled={!cmdCheck.ok}
                          onClick={() => handleDialogBuild(def.id, 'commander')}
                          className="min-h-[44px] px-3 rounded-lg border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:border-slate-800 disabled:bg-slate-900/70 disabled:text-slate-500 text-sky-200 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                        >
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
    </div>
  );
}
