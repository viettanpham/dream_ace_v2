import { BtnIcon } from '../BtnIcon';
import type {
  AdminConfig,
  BaseFaction,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  NationConfig,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import {
  DOMAIN_COLOR,
  getRosterById,
  type RosterVssManager,
} from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import {
  sanitizeAutoMissionsConfig,
  sanitizeBaseAutoOrders,
} from '../../engine/autoMissions';
import { getBaseBuffView } from '../../engine/baseBuffs';
import { getUsedBuildSlots } from '../../engine/baseBuildingsEngine';
import {
  computeBaseLifeMonthlyCredits,
  getBaseGarrisonCap,
} from '../../engine/baseEconomy';
import { formatEffectRow, getManagerEffectRows } from '../../engine/baseEffects';
import {
  computePopulationStep,
  getOwnerViewScore,
  getSecurityBand,
} from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import {
  getBaseBuildSlots,
  getBaseEffectivePopCap,
} from '../../engine/capitalScale';
import {
  getBaseSiege,
  getSiegePct,
  sanitizeBaseSiegeConfig,
} from '../../engine/baseSiege';
import { getSectorFaction, neighbours } from '../../engine/frontline';
import { getBaseManagers } from '../../engine/managers';
import { getAreaEffectsAt } from '../../engine/worldFx';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { groupBasesByHops } from '../../utils/baseListGroups';
import { useShowAdditionalInfo } from '../../utils/showAdditionalInfo';
import { formatWorldDuration } from '../../utils/worldClockView';
import { NewsLineContent } from '../NewsLineContent';
import { PilotThumbImage, useRosterThumbLookup } from '../library/PilotThumbImage';
import { BaseBuffList } from './BaseBuffList';
import { BaseFundCharts } from './BaseHistoryChart';
import { BaseLocationMiniMap } from './BaseLocationMiniMap';

export interface BaseOverviewTabProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
}

export interface ResolvedBaseManagerEntry {
  char: RosterVssManager;
  summary: string;
  effectLines: string[];
  buffCount: number;
  monthsInOffice: number | null;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function computeProjectedDailyPopGrowthPct(
  life: BaseLifeState,
  baseType: BaseType,
  cfg: BaseLifeConfig,
  faction: BaseFaction = 'allied',
  underAttack: boolean = false
): { maxPop: number; dailyPct: number } {
  const completedBuildings = life.buildings
    .filter((b) => b.level > 0)
    .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));

  const mods = getBaseModifiers(
    {
      baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: completedBuildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
    },
    cfg
  );

  const basePopCap = getBaseEffectivePopCap(life, baseType, cfg, 100);
  const maxPop = getBaseEffectivePopCap(
    life,
    baseType,
    cfg,
    mods.popCapMultPct
  );

  const ownerScore = getOwnerViewScore(life, faction);
  const step = computePopulationStep({
    pop: life.pop,
    popCarry: life.popCarry ?? 0,
    maxPop,
    basePopCap,
    ownerScore,
    supply: life.supply,
    underAttack,
    days: 1,
    cfg,
    attractionPct: mods.attractionPct,
    popGrowthPct: mods.popGrowthPct,
    deathPct: mods.extra.deathPct ?? 0,
  });

  const dailyDelta = step.naturalDelta + step.migrationDelta;
  const dailyPct = life.pop > 0 ? (dailyDelta / life.pop) * 100 : 0;
  return { maxPop, dailyPct };
}

function formatSignedRatePct(ratePct: number, locale: string): string {
  const rounded = Math.round(ratePct * 10) / 10;
  const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
  const absFormatted = Math.abs(rounded).toLocaleString(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${sign}${absFormatted}%`;
}

export function resolveBaseManagersView(
  pilot: PilotAccount,
  sectorId: string,
  nationCfg: NationConfig,
  lang: 'vi' | 'en'
): ResolvedBaseManagerEntry[] {
  return getBaseManagers(pilot, sectorId)
    .slice(0, 3)
    .map((id) => {
      const char = getRosterById(id);
      if (!char || char.group !== 'vss_manager') return null;
      const rows = getManagerEffectRows(id, nationCfg);
      const effectLines = rows.map((r) => formatEffectRow(r, lang));
      const firstEffect = effectLines[0] ?? '';
      const suffix = effectLines.length > 1 ? '…' : '';
      const entry = pilot.managers?.byId?.[id] as
        | { monthsInOffice?: unknown }
        | undefined;
      const monthsInOffice =
        typeof entry?.monthsInOffice === 'number' &&
        Number.isFinite(entry.monthsInOffice)
          ? Math.max(0, Math.floor(entry.monthsInOffice))
          : null;
      return {
        char,
        summary: firstEffect
          ? `${char.name} · ${char.title} · ${firstEffect}${suffix}`
          : `${char.name} · ${char.title}`,
        effectLines,
        buffCount: Math.max(effectLines.length, char.buffs.length),
        monthsInOffice,
      };
    })
    .filter((x): x is ResolvedBaseManagerEntry => Boolean(x));
}

export function getBaseAutoActionsLog(
  pilot: PilotAccount,
  sectorId: string,
  limit = 3
) {
  return (pilot.worldNews ?? [])
    .filter((entry) => {
      if (entry.sectorId !== sectorId && entry.otherId !== sectorId) return false;
      if (
        entry.kind === 'managers' ||
        entry.kind === 'garrison' ||
        entry.kind === 'building'
      ) {
        return true;
      }
      if (entry.kind === 'mission' && entry.params?.missionKind === 'auto_run') {
        return true;
      }
      if (entry.kind === 'takeover' && entry.params?.auto === true) {
        return true;
      }
      return false;
    })
    .slice(-limit)
    .reverse();
}

export interface BaseManagerCompactLineProps {
  baseManagers: ResolvedBaseManagerEntry[];
}

export function BaseManagerCompactLine({
  baseManagers,
}: BaseManagerCompactLineProps) {
  const { t } = useI18n();
  const getThumbUrls = useRosterThumbLookup();

  return (
    <div
      data-testid="base-overview-manager-line"
      className="rounded-lg border border-slate-800 bg-[#0D1320] px-3.5 py-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-200 min-w-0"
    >
      <span className="font-semibold text-slate-400 shrink-0">
        {t('baseScreen.overview.managerPrefix')}
      </span>
      {baseManagers.length === 0 ? (
        <span className="text-slate-300">
          {t('baseScreen.overview.managerDeputy')}
        </span>
      ) : (
        baseManagers.map((item, idx) => (
          <span
            key={item.char.id}
            data-testid={`base-overview-manager-item-${item.char.id}`}
            className="inline-flex items-center gap-1.5 min-w-0 break-words"
          >
            {idx > 0 && (
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
            )}
            <PilotThumbImage
              urls={getThumbUrls(item.char.id)}
              alt={item.char.name}
              code={item.char.code}
              accentColor={DOMAIN_COLOR[item.char.domain]}
              fallbackMode="silhouette"
              containerClassName="w-6 h-6 shrink-0 rounded-full overflow-hidden border border-slate-700/80 bg-slate-900 inline-flex items-center justify-center"
            />
            <span className="break-words">{item.summary}</span>
          </span>
        ))
      )}
    </div>
  );
}

export interface BaseManagerSectionContentProps {
  sector: SectorDefinition;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  baseManagers: ResolvedBaseManagerEntry[];
  showManagerLine: boolean;
}

export function BaseManagerSectionContent({
  sector,
  pilot,
  adminConfig,
  baseManagers,
  showManagerLine,
}: BaseManagerSectionContentProps) {
  const { lang, t } = useI18n();
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const openLibraryEntry = useGameStore((s) => s.openLibraryEntry);
  const openCommandSubTab = useGameStore((s) => s.openCommandSubTab);
  const getThumbUrls = useRosterThumbLookup();
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const autoActions = getBaseAutoActionsLog(pilot, sector.id, 3);

  const handleOpenProfile = (charId: string) => {
    openBaseScreen(null);
    openLibraryEntry('vss_manager', charId);
  };

  const handleChangeManager = () => {
    openBaseScreen(null);
    openCommandSubTab('staff');
  };

  if (!showManagerLine) {
    return (
      <p
        data-testid="base-manager-switch-off"
        className="text-xs text-slate-400 leading-relaxed"
      >
        {t('baseScreen.v2.manager.switchOffNote')}
      </p>
    );
  }

  return (
    <div data-testid="base-manager-section-content" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <BaseManagerCompactLine baseManagers={baseManagers} />
        </div>
        <button data-tone="edit"
          type="button"
          data-testid="base-manager-change-btn"
          onClick={handleChangeManager}
          className="min-h-[44px] px-3 rounded-lg border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-100 text-xs font-semibold shrink-0 cursor-pointer"
        ><BtnIcon n="edit" gap />
          {t('baseScreen.v2.manager.changeBtn')}
        </button>
      </div>

      {baseManagers.length > 0 && (
        <div className="space-y-2.5 min-w-0">
          {baseManagers.map((item) => {
            const domainLabel = t(
              `command.staff.stat.${item.char.domain}` as TranslationKey
            );
            const allBuffLines =
              item.effectLines.length > 0
                ? item.effectLines
                : [...item.char.buffs];
            return (
              <div
                key={item.char.id}
                data-testid={`base-manager-card-${item.char.id}`}
                className="rounded-lg border border-slate-800/90 bg-[#090E18] p-3 space-y-2 min-w-0"
              >
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <button
                    type="button"
                    data-testid={`base-manager-avatar-btn-${item.char.id}`}
                    aria-label={t('baseScreen.v2.manager.profileHint')}
                    title={t('baseScreen.v2.manager.profileHint')}
                    onClick={() => handleOpenProfile(item.char.id)}
                    className="min-w-[44px] min-h-[44px] rounded-full p-0.5 border border-slate-700 hover:border-amber-400/80 transition-colors cursor-pointer shrink-0 bg-slate-900 inline-flex items-center justify-center"
                  >
                    <PilotThumbImage
                      urls={getThumbUrls(item.char.id)}
                      alt={item.char.name}
                      code={item.char.code}
                      accentColor={DOMAIN_COLOR[item.char.domain]}
                      fallbackMode="silhouette"
                      containerClassName="w-10 h-10 rounded-full overflow-hidden inline-flex items-center justify-center"
                    />
                  </button>

                  <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <span className="font-bold text-slate-100 text-sm">
                        {item.char.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-200 text-[11px] font-medium">
                        {domainLabel}
                      </span>
                      <span className="text-amber-300 font-mono-nums font-medium">
                        {t('baseScreen.v2.manager.buffCount', {
                          count: item.buffCount,
                        })}
                      </span>
                    </div>
                    <p className="text-slate-300 break-words">
                      <span className="text-slate-400">
                        {t('baseScreen.v2.manager.personalityLabel')}{' '}
                      </span>
                      {item.char.personality}
                    </p>
                    {item.monthsInOffice !== null && (
                      <p className="text-slate-300 font-mono-nums">
                        {t('baseScreen.v2.manager.monthsInOffice', {
                          months: item.monthsInOffice,
                        })}
                      </p>
                    )}
                  </div>
                </div>

                {/* Expanded buffs + narrative buffs + quirk */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-xs min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {t('baseScreen.v2.manager.buffsHeading')}
                  </div>
                  <ul className="space-y-1 text-slate-200 list-disc pl-4">
                    {allBuffLines.map((line, i) => (
                      <li key={i} className="break-words">
                        {line}
                      </li>
                    ))}
                    {item.effectLines.length > 0 &&
                      item.char.buffs.map((b, i) => (
                        <li
                          key={`desc-${i}`}
                          className="break-words text-slate-300"
                        >
                          {b}
                        </li>
                      ))}
                  </ul>

                  {item.char.weakness && (
                    <p className="text-rose-200/90 break-words pt-0.5">
                      <span className="font-semibold text-rose-300">
                        {t('baseScreen.v2.manager.quirkLabel')}{' '}
                      </span>
                      {item.char.weakness}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Last 3 auto actions from base log */}
      <div
        data-testid="base-manager-auto-actions"
        className="pt-2 border-t border-slate-800/80 space-y-1.5 min-w-0"
      >
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {t('baseScreen.v2.manager.autoActionsHeading')}
        </h3>
        {autoActions.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('baseScreen.v2.manager.autoActionsEmpty')}
          </p>
        ) : (
          <ul className="space-y-1 min-w-0">
            {autoActions.map((entry, idx) => (
              <li
                key={`${entry.day}-${entry.kind}-${idx}`}
                data-testid={`base-manager-auto-action-${idx}`}
                className="text-xs text-slate-200 rounded border border-slate-800/80 bg-[#090E18] px-2.5 py-1.5 break-words min-w-0"
              >
                <NewsLineContent
                  entry={entry}
                  bands={baseLifeCfg.security.bands}
                  lang={lang}
                  t={t}
                  worldTime={adminConfig?.worldTime}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export interface BaseFundBlockProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  includeCharts?: boolean;
}

export function BaseFundBlock({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
  includeCharts = false,
}: BaseFundBlockProps) {
  const { lang, t } = useI18n();
  const showAdditionalInfo = useShowAdditionalInfo();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const totalMonthly = computeBaseLifeMonthlyCredits(
    sector,
    baseState,
    baseLifeCfg
  );
  const splitBase = Math.max(0, Math.round(baseLifeCfg.economy.splitBasePct));
  const splitNation = Math.max(
    0,
    Math.round(baseLifeCfg.economy.splitNationPct)
  );
  const splitCmd = Math.max(
    0,
    Math.round(baseLifeCfg.economy.splitCommanderPct)
  );
  const baseMonthlyShare = Math.round((totalMonthly * splitBase) / 100);
  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const battleMonth = life.battleMonth;
  const showBattleMonth =
    battleMonth !== undefined && battleMonth.month === currentMonth;

  return (
    <div className="space-y-1.5 min-w-0">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {t('baseScreen.overview.fundHeading')}
      </h2>
      <p
        data-testid="base-overview-fund"
        className="text-lg font-bold font-mono-nums text-amber-300 break-words"
      >
        {typeof life.fundWp === 'number'
          ? t('baseScreen.overview.fundAmountWithWp', {
              fund: Math.round(life.fund).toLocaleString(locale),
              wp: Math.max(0, Math.round(life.fundWp)).toLocaleString(locale),
            })
          : t('baseScreen.overview.fundAmount', {
              fund: Math.round(life.fund).toLocaleString(locale),
            })}
      </p>
      {showBattleMonth && battleMonth && (
        <p
          data-testid="base-overview-battle-month"
          className="text-xs font-mono-nums text-cyan-300 break-words"
        >
          {t('baseScreen.overview.battleMonthLine', {
            cr: Math.max(0, Math.round(battleMonth.cr)).toLocaleString(locale),
            wp: Math.max(0, Math.round(battleMonth.wp)).toLocaleString(locale),
            n: Math.max(0, Math.round(battleMonth.n)).toLocaleString(locale),
          })}
        </p>
      )}
      <p
        data-testid="base-overview-income-split"
        className="text-xs font-mono-nums text-slate-300 break-words"
      >
        {showAdditionalInfo
          ? t('baseScreen.overview.incomeSplitLine', {
              monthly: baseMonthlyShare.toLocaleString(locale),
              base: splitBase,
              nation: splitNation,
              cmd: splitCmd,
            })
          : t('baseScreen.overview.incomeSimpleLine', {
              monthly: baseMonthlyShare.toLocaleString(locale),
            })}
      </p>
      {includeCharts && (
        <BaseFundCharts
          months={life.history?.months ?? []}
          locale={locale}
        />
      )}
    </div>
  );
}

export interface BaseLocationAndStatusContentProps extends BaseOverviewTabProps {
  includeBuffsInLeft?: boolean;
  includeFundInRight?: boolean;
}

export function BaseLocationAndStatusContent({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
  includeBuffsInLeft = false,
  includeFundInRight = false,
}: BaseLocationAndStatusContentProps) {
  const { lang, t } = useI18n();
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const setActiveTab = useGameStore((s) => s.setActiveTab);
  const selectSector = useGameStore((s) => s.selectSector);
  const requestMapFocus = useGameStore((s) => s.requestMapFocus);
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const baseLifeCfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const rawWorldDay =
    typeof pilot.worldClock?.worldDay === 'number' &&
    Number.isFinite(pilot.worldClock.worldDay)
      ? Math.max(0, pilot.worldClock.worldDay)
      : 0;

  const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);
  const siege = getBaseSiege(baseState, sector.baseType, siegeCfg);
  const siegePct = getSiegePct(siege);

  const safeScore = clamp(Math.round(life.score), 0, 100);
  const { band } = getSecurityBand(safeScore, baseLifeCfg);
  const bandLabel = lang === 'en' ? band.labelEn : band.labelVi;
  const safeSupply = clamp(Math.round(life.supply), 0, 100);

  const { maxPop, dailyPct } = computeProjectedDailyPopGrowthPct(
    life,
    sector.baseType,
    baseLifeCfg,
    baseState.faction,
    baseState.underAttack
  );
  const popRateStr = formatSignedRatePct(dailyPct, locale);

  const baseNews = (pilot.worldNews ?? [])
    .filter((entry) => entry.sectorId === sector.id || entry.otherId === sector.id)
    .slice(-5)
    .reverse();

  const mapNodes = getMapNodes();
  const alliedNodeIds = mapNodes
    .filter((n) => getSectorFaction(pilot, n.id) === 'allied')
    .map((n) => n.id);
  const capitalHomeIds = mapNodes
    .filter(
      (n) =>
        n.baseType === 'capital' && getSectorFaction(pilot, n.id) === 'allied'
    )
    .map((n) => n.id);
  const homeIds = capitalHomeIds.length > 0 ? capitalHomeIds : alliedNodeIds;
  const hopGroups = groupBasesByHops(
    mapNodes.map((n) => ({ id: n.id, name: getSectorName(lang, n.id) })),
    neighbours,
    homeIds,
    () => true
  );
  const hopById = new Map<string, number>();
  for (const grp of hopGroups) {
    for (const id of grp.ids) {
      hopById.set(id, grp.hop);
    }
  }
  const neighbourIds = neighbours(sector.id).filter((id) => id !== sector.id);

  const handleViewOnMap = () => {
    openBaseScreen(null);
    setActiveTab('map');
    selectSector(sector.id);
    requestMapFocus(sector.id);
  };

  // Summary line 1: Forces
  const garrisonReady = Math.max(0, Math.floor(life.garrison.ready));
  const garrisonRepairing = (life.garrison.damagedUntil ?? []).length;
  const garrisonOccupied = garrisonReady + garrisonRepairing;
  const garrisonCap = getBaseGarrisonCap(life, sector.baseType, baseLifeCfg);
  const summaryForcesText = t('baseScreen.overview.summaryForces', {
    occupied: garrisonOccupied,
    cap: garrisonCap,
    ready: garrisonReady,
    repairing: garrisonRepairing,
  });

  // Summary line 2: Auto missions
  const autoMissionsCfg = sanitizeAutoMissionsConfig(adminConfig.autoMissions);
  const autoOrders = sanitizeBaseAutoOrders(baseState.autoOrders, autoMissionsCfg);
  const activeOrderParts: string[] = [];
  if (autoMissionsCfg.switchOn) {
    for (const kind of ['patrol', 'pirate'] as const) {
      const entry = autoOrders[kind];
      if (!entry.on) continue;
      const orderLabel = t(
        `baseScreen.missions.autoOrders.${kind}` as TranslationKey
      );
      if (entry.untilDay === null) {
        activeOrderParts.push(
          t('baseScreen.overview.summaryAutoOrderForever', {
            label: orderLabel,
          })
        );
      } else {
        const remDays = Math.max(0, Math.ceil(entry.untilDay - rawWorldDay));
        activeOrderParts.push(
          t('baseScreen.overview.summaryAutoOrderTimed', {
            label: orderLabel,
            days: remDays,
          })
        );
      }
    }
  }
  const summaryAutoText = t('baseScreen.overview.summaryAuto', {
    detail:
      activeOrderParts.length > 0
        ? activeOrderParts.join(', ')
        : t('baseScreen.overview.summaryAutoOff'),
  });

  // Summary line 3: Buildings
  const totalBuildSlots = getBaseBuildSlots(life, sector.baseType, baseLifeCfg);
  const usedBuildSlots = getUsedBuildSlots(life);
  const buildingCatalog =
    baseLifeCfg.buildings.catalog.length > 0
      ? baseLifeCfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const buildingCatalogMap = new Map(buildingCatalog.map((d) => [d.id, d]));
  const inProgressBuildings = life.buildings
    .filter((b) => b.doneDay !== null && b.doneDay !== undefined)
    .sort((a, b) => (a.doneDay ?? 0) - (b.doneDay ?? 0));
  const buildingStatusDetail =
    inProgressBuildings.length > 0
      ? (() => {
          const earliest = inProgressBuildings[0];
          const def = buildingCatalogMap.get(earliest.id);
          const bName = def
            ? lang === 'en'
              ? def.nameEn
              : def.nameVi
            : earliest.id;
          const remDays = Math.max(
            0,
            (earliest.doneDay ?? rawWorldDay) - rawWorldDay
          );
          const duration = formatWorldDuration(remDays, lang);
          return inProgressBuildings.length > 1
            ? t('baseScreen.buildings.multiRunningDuration', {
                count: inProgressBuildings.length,
                name: bName,
                duration,
              })
            : t('baseScreen.overview.summaryBuildingActive', {
                name: bName,
                duration,
              });
        })()
      : t('baseScreen.overview.summaryBuildingNone');
  const summaryBuildingsText = t('baseScreen.overview.summaryBuildings', {
    used: usedBuildSlots.toLocaleString(locale),
    total: totalBuildSlots.toLocaleString(locale),
    building: buildingStatusDetail,
  });

  return (
    <div className="space-y-3 min-w-0">
      <section
        data-testid="base-overview-location-card"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-3 min-w-0"
      >
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {t('baseScreen.overview.locationHeading')}
        </h2>

        <BaseLocationMiniMap
          sector={sector}
          pilot={pilot}
          neighbourIds={neighbourIds}
          hopById={hopById}
          onViewOnMap={handleViewOnMap}
        />

        <div
          data-testid="base-overview-summary"
          className="pt-2 border-t border-slate-800/80 space-y-1 text-xs text-slate-200 min-w-0"
        >
          <p
            data-testid="base-overview-summary-forces"
            className="font-mono-nums break-words"
          >
            {summaryForcesText}
          </p>
          <p data-testid="base-overview-summary-auto" className="break-words">
            {summaryAutoText}
          </p>
          <p
            data-testid="base-overview-summary-buildings"
            className="font-mono-nums break-words"
          >
            {summaryBuildingsText}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        {/* Left column: Khiên, HP, An ninh, Tiếp tế, (optional Buffs), Dân */}
        <section
          data-testid="base-overview-left"
          className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-3.5 min-w-0"
        >
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('baseScreen.overview.statusHeading')}
          </h2>

          {/* Khiên */}
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs min-w-0">
              <span className="font-medium text-cyan-300 truncate">
                {t('map.siege.shieldLabel')}
              </span>
              <span
                data-testid="base-overview-shield-value"
                className="font-mono-nums text-slate-200 font-semibold shrink-0"
              >
                {siege.shield.toLocaleString(locale)} /{' '}
                {siege.maxShield.toLocaleString(locale)} ({siegePct.shieldPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                data-testid="base-overview-shield-bar"
                className="h-full bg-cyan-400 transition-all"
                style={{ width: `${siegePct.shieldPct}%` }}
              />
            </div>
          </div>

          {/* HP */}
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs min-w-0">
              <span className="font-medium text-amber-300 truncate">
                {t('map.siege.hpLabel')}
              </span>
              <span
                data-testid="base-overview-hp-value"
                className="font-mono-nums text-slate-200 font-semibold shrink-0"
              >
                {siege.hp.toLocaleString(locale)} /{' '}
                {siege.maxHp.toLocaleString(locale)} ({siegePct.hpPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                data-testid="base-overview-hp-bar"
                className="h-full bg-amber-500 transition-all"
                style={{ width: `${siegePct.hpPct}%` }}
              />
            </div>
          </div>

          {/* An ninh */}
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs min-w-0">
              <span className="font-medium text-slate-300 truncate">
                {t('baseScreen.overview.securityLabel')}
              </span>
              <span
                data-testid="base-overview-security-value"
                className="font-mono-nums text-slate-200 font-semibold shrink-0 inline-flex items-center gap-1.5"
              >
                <span
                  className="w-2 h-2 rounded-full inline-block shrink-0"
                  style={{ backgroundColor: band.colorHex }}
                />
                <span>
                  {bandLabel} ({safeScore}/100)
                </span>
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                data-testid="base-overview-security-bar"
                className="h-full transition-all"
                style={{
                  width: `${safeScore}%`,
                  backgroundColor: band.colorHex,
                }}
              />
            </div>
          </div>

          {/* Tiếp tế */}
          <div className="space-y-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs min-w-0">
              <span className="font-medium text-emerald-300 truncate">
                {t('baseScreen.overview.supplyLabel')}
              </span>
              <span
                data-testid="base-overview-supply-value"
                className="font-mono-nums text-slate-200 font-semibold shrink-0"
              >
                {safeSupply}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                data-testid="base-overview-supply-bar"
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${safeSupply}%` }}
              />
            </div>
          </div>

          {includeBuffsInLeft && (
            <div
              data-testid="base-overview-buffs"
              className="pt-2 border-t border-slate-800/80 space-y-1.5 min-w-0"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {t('baseBuffs.title')}
              </h3>
              <BaseBuffList
                rows={getBaseBuffView(pilot, sector.id, lang, adminConfig.baseBuffs)}
                areaEffects={getAreaEffectsAt(pilot, sector.id, adminConfig, lang)}
                showReason={true}
                compact
                emptyLabel={true}
                testId="base-overview-buffs-list"
              />
            </div>
          )}

          {/* Dân cư */}
          <div className="pt-2 border-t border-slate-800/80 min-w-0">
            <p
              data-testid="base-overview-pop-line"
              className="text-sm font-mono-nums text-slate-200 font-medium break-words"
            >
              {t('baseScreen.overview.popLine', {
                pop: Math.round(life.pop).toLocaleString(locale),
                cap: maxPop.toLocaleString(locale),
                rate: popRateStr,
              })}
            </p>
          </div>
        </section>

        {/* Right column: (optional Fund) + 5 tin tức gần nhất */}
        <section
          data-testid="base-overview-right"
          className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-4 min-w-0"
        >
          {includeFundInRight && (
            <BaseFundBlock
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          )}

          <div
            className={`${includeFundInRight ? 'pt-3 border-t border-slate-800/80 ' : ''}space-y-2 min-w-0`}
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('baseScreen.overview.newsHeading')}
            </h3>
            {baseNews.length === 0 ? (
              <p
                data-testid="base-overview-news-empty"
                className="text-xs text-slate-400"
              >
                {t('baseScreen.overview.noNews')}
              </p>
            ) : (
              <ul
                data-testid="base-overview-news-list"
                className="space-y-1.5 min-w-0"
              >
                {baseNews.map((entry, idx) => (
                  <li
                    key={`${entry.day}-${entry.kind}-${entry.sectorId}-${idx}`}
                    data-testid={`base-overview-news-item-${idx}`}
                    className="min-h-[44px] sm:min-h-0 flex items-center text-xs text-slate-200 leading-relaxed rounded border border-slate-800/80 bg-[#090E18] px-2.5 py-2 break-words min-w-0"
                  >
                    <NewsLineContent
                      entry={entry}
                      bands={baseLifeCfg.security.bands}
                      lang={lang}
                      t={t}
                      worldTime={adminConfig?.worldTime}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

/**
 * Legacy composite view (no tab wrapper) kept exported so existing tests importing
 * BaseOverviewTab directly continue exercising the same visual pieces.
 */
export function BaseOverviewTab({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
}: BaseOverviewTabProps) {
  const { lang } = useI18n();
  const nationCfg = sanitizeNationConfig(adminConfig.nation);
  const showManagerLine = nationCfg.switches.managers;
  const baseManagers = showManagerLine
    ? resolveBaseManagersView(pilot, sector.id, nationCfg, lang)
    : [];

  return (
    <div className="flex flex-col gap-3 min-w-0">
      {showManagerLine && <BaseManagerCompactLine baseManagers={baseManagers} />}
      <BaseLocationAndStatusContent
        sector={sector}
        baseState={baseState}
        life={life}
        pilot={pilot}
        adminConfig={adminConfig}
        includeBuffsInLeft
        includeFundInRight
      />
    </div>
  );
}
