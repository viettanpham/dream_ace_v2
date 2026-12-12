import type {
  AdminConfig,
  BaseFaction,
  BaseLifeConfig,
  BaseLifeState,
  BaseRuntimeState,
  BaseType,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import { DOMAIN_COLOR, getRosterById } from '../../data/characterRoster';
import { getMapNodes } from '../../data/maps';
import {
  sanitizeAutoMissionsConfig,
  sanitizeBaseAutoOrders,
} from '../../engine/autoMissions';
import { getEffectiveBaseTier } from '../../engine/baseBuildingsEngine';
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
import { getTierPopCap, sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { getBaseBuffView } from '../../engine/baseBuffs';
import {
  getSectorFaction,
  isContested,
  neighbours,
} from '../../engine/frontline';
import { getBaseManagers } from '../../engine/managers';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import {
  getBaseSiege,
  getSiegePct,
  sanitizeBaseSiegeConfig,
} from '../../engine/baseSiege';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { groupBasesByHops } from '../../utils/baseListGroups';
import { useShowAdditionalInfo } from '../../utils/showAdditionalInfo';
import { formatWorldDuration } from '../../utils/worldClockView';
import { NewsLineContent } from '../NewsLineContent';
import { PilotThumbImage, useRosterThumbLookup } from '../library/PilotThumbImage';
import { BaseBuffList } from './BaseBuffList';

export interface BaseOverviewTabProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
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
    .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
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

  const tierRow =
    cfg.tiers[clamp(mods.effectiveTier, 1, cfg.tiers.length) - 1] ?? cfg.tiers[0];
  const basePopCap = getTierPopCap(cfg, tierRow);
  const maxPop = Math.max(
    0,
    Math.round(basePopCap * (mods.popCapMultPct / 100))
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

export function BaseOverviewTab({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
}: BaseOverviewTabProps) {
  const { lang, t } = useI18n();
  const showAdditionalInfo = useShowAdditionalInfo();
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

  // Left column values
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

  // Right column values
  const totalMonthly = computeBaseLifeMonthlyCredits(
    sector,
    baseState,
    baseLifeCfg
  );
  const splitBase = Math.max(0, Math.round(baseLifeCfg.economy.splitBasePct));
  const splitNation = Math.max(0, Math.round(baseLifeCfg.economy.splitNationPct));
  const splitCmd = Math.max(
    0,
    Math.round(baseLifeCfg.economy.splitCommanderPct)
  );
  const baseMonthlyShare = Math.round((totalMonthly * splitBase) / 100);
  const currentMonth = Math.max(1, Math.floor(pilot.campaignMonth || 1));
  const battleMonth = life.battleMonth;
  const showBattleMonth =
    battleMonth !== undefined && battleMonth.month === currentMonth;

  const baseNews = (pilot.worldNews ?? [])
    .filter((entry) => entry.sectorId === sector.id || entry.otherId === sector.id)
    .slice(-5)
    .reverse();

  const nationCfg = sanitizeNationConfig(adminConfig.nation);
  const showManagerLine = nationCfg.switches.managers;
  const getThumbUrls = useRosterThumbLookup();
  const baseManagers = showManagerLine
    ? getBaseManagers(pilot, sector.id)
        .slice(0, 3)
        .map((id) => {
          const char = getRosterById(id);
          if (!char || char.group !== 'vss_manager') return null;
          const rows = getManagerEffectRows(id, nationCfg);
          const firstEffect = rows[0] ? formatEffectRow(rows[0], lang) : '';
          const suffix = rows.length > 1 ? '…' : '';
          return {
            char,
            summary: firstEffect
              ? `${char.name} · ${char.title} · ${firstEffect}${suffix}`
              : `${char.name} · ${char.title}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : [];

  // Location card: current base + neighbour chips with faction, fighting state, and hop count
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
  const locationIds = [
    sector.id,
    ...neighbours(sector.id).filter((id) => id !== sector.id),
  ];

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
  const effectiveTier = getEffectiveBaseTier(life, baseLifeCfg, sector.baseType);
  const slotTier =
    sector.baseType === 'capital'
      ? Math.min(5, baseLifeCfg.tiers.length)
      : effectiveTier;
  const tierIdx = Math.max(
    0,
    Math.min(baseLifeCfg.tiers.length - 1, slotTier - 1)
  );
  const tierRow = baseLifeCfg.tiers[tierIdx] ?? baseLifeCfg.tiers[0];
  const totalBuildSlots = Math.max(0, Math.round(tierRow?.slots ?? 0));
  const usedBuildSlots = life.buildings.filter(
    (b) => b.level > 0 || (b.doneDay !== null && b.doneDay !== undefined)
  ).length;
  const buildingCatalog =
    baseLifeCfg.buildings.catalog.length > 0
      ? baseLifeCfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const buildingCatalogMap = new Map(buildingCatalog.map((d) => [d.id, d]));
  const inProgressBuilding = life.buildings.find(
    (b) => b.doneDay !== null && b.doneDay !== undefined
  );
  const buildingStatusDetail = inProgressBuilding
    ? (() => {
        const def = buildingCatalogMap.get(inProgressBuilding.id);
        const bName = def
          ? lang === 'en'
            ? def.nameEn
            : def.nameVi
          : inProgressBuilding.id;
        const remDays = Math.max(
          0,
          (inProgressBuilding.doneDay ?? rawWorldDay) - rawWorldDay
        );
        return t('baseScreen.overview.summaryBuildingActive', {
          name: bName,
          duration: formatWorldDuration(remDays, lang),
        });
      })()
    : t('baseScreen.overview.summaryBuildingNone');
  const summaryBuildingsText = t('baseScreen.overview.summaryBuildings', {
    used: usedBuildSlots,
    total: totalBuildSlots,
    building: buildingStatusDetail,
  });

  const locationCardEl = (
    <section
      data-testid="base-overview-location-card"
      className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {t('baseScreen.overview.locationHeading')}
        </h2>
        <button
          type="button"
          data-testid="base-overview-view-map"
          onClick={handleViewOnMap}
          className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded border border-sky-500/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          {t('command.dialog.viewOnMap')}
        </button>
      </div>

      <div
        data-testid="base-overview-location-chips"
        className="flex flex-wrap items-center gap-2 min-w-0"
      >
        {locationIds.map((id) => {
          const isCurrent = id === sector.id;
          const bs = pilot.baseStates?.[id];
          const faction = getSectorFaction(pilot, id);
          const factionText = t(
            `baseScreen.overview.factionShort.${faction}` as TranslationKey
          );
          const isFighting = Boolean(bs?.underAttack) || isContested(pilot, id);
          const hop = hopById.get(id) ?? -1;
          const hopText =
            hop >= 0 ? t('baseScreen.overview.hopCount', { hop }) : '—';
          return (
            <span
              key={id}
              data-testid={`base-overview-location-chip-${id}`}
              className={`inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded border px-2.5 py-1.5 text-xs min-w-0 break-words ${
                isCurrent
                  ? 'border-sky-400/70 bg-sky-500/10 text-slate-100 font-semibold'
                  : 'border-slate-700/90 bg-slate-950/75 text-slate-200'
              }`}
            >
              <span className="truncate max-w-full">
                {getSectorName(lang, id)}
              </span>
              {isCurrent && (
                <span className="text-sky-300 font-normal">
                  ({t('baseScreen.overview.currentTag')})
                </span>
              )}
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-300">{factionText}</span>
              {isFighting && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-rose-300 font-semibold">
                    {t('baseScreen.overview.fightingTag')}
                  </span>
                </>
              )}
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-nums text-slate-400">{hopText}</span>
            </span>
          );
        })}
      </div>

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
  );

  const gridEl = (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
      {/* Left column: Khiên, HP, An ninh, Tiếp tế, Dân */}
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

        {/* Buff căn cứ */}
        <div
          data-testid="base-overview-buffs"
          className="pt-2 border-t border-slate-800/80 space-y-1.5 min-w-0"
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('baseBuffs.title')}
          </h3>
          <BaseBuffList
            rows={getBaseBuffView(pilot, sector.id, lang, adminConfig.baseBuffs)}
            showReason={true}
            compact
            emptyLabel={true}
            testId="base-overview-buffs-list"
          />
        </div>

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

      {/* Right column: Quỹ căn cứ + chia thu nhập + 5 tin tức gần nhất */}
      <section
        data-testid="base-overview-right"
        className="rounded-lg border border-slate-800 bg-[#0D1320] p-4 space-y-4 min-w-0"
      >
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
                  wp: Math.max(0, Math.round(life.fundWp)).toLocaleString(
                    locale
                  ),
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
                cr: Math.max(0, Math.round(battleMonth.cr)).toLocaleString(
                  locale
                ),
                wp: Math.max(0, Math.round(battleMonth.wp)).toLocaleString(
                  locale
                ),
                n: Math.max(0, Math.round(battleMonth.n)).toLocaleString(
                  locale
                ),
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
        </div>

        <div className="pt-3 border-t border-slate-800/80 space-y-2 min-w-0">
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
  );

  return (
    <div
      data-testid="base-overview-tab"
      className="flex flex-col gap-3 min-w-0"
    >
      {showManagerLine && (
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
      )}
      {locationCardEl}
      {gridEl}
    </div>
  );
}
