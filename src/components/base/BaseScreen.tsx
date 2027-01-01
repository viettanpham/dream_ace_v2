import { BtnIcon } from '../BtnIcon';
import { Building2, ClipboardList, Coins, Newspaper, Shield, Swords, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import { DEFAULT_BASE_TRAITS } from '../../data/baseTraits';
import { getMapNodeById } from '../../data/maps';
import {
  sanitizeAutoMissionsConfig,
  sanitizeBaseAutoOrders,
} from '../../engine/autoMissions';
import { getBaseBuffView } from '../../engine/baseBuffs';
import { getUsedBuildSlots } from '../../engine/baseBuildingsEngine';
import { computeBaseLifeMonthlyCredits } from '../../engine/baseEconomy';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { getBaseBuildSlots } from '../../engine/capitalScale';
import {
  getBaseSiege,
  getSiegePct,
  sanitizeBaseSiegeConfig,
} from '../../engine/baseSiege';
import {
  formatMkLabel,
  getBaseLevel,
  getBaseMk,
  getBaseTypeRow,
} from '../../engine/baseTypes';
import { getBaseGearWarehouseStatus } from '../../engine/gearMarket';
import { getActiveEventEffects } from '../../engine/event3';
import { getAreaEffectsAt } from '../../engine/worldFx';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeTraitDef,
  BaseLifeTraitEffects,
  WorldNewsEntry,
} from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';
import { registerBaseScreen } from '../MapView';
import { NewsLineContent } from '../NewsLineContent';
import { BaseActionsSection } from './BaseActionsSection';
import { BaseBuffChip, BaseBuffList } from './BaseBuffList';
import { BaseBuildingsTab } from './BaseBuildingsTab';
import { BaseEventsSection } from './BaseEventsSection';
import {
  BaseForcesSection,
  computeForcesPoolSummary,
} from './BaseForcesSection';
import { BaseCivilForceSection } from './BaseCivilForceSection';
import { getBaseFreelancers } from '../../engine/civilForce';
import { BaseGearWarehouseSection } from './BaseGearWarehouseSection';
import {
  BaseHistoryChart,
  formatBaseFundSummary,
  formatBaseHistorySummary,
} from './BaseHistoryChart';
import { BaseMissionsTab } from './BaseMissionsTab';
import {
  BaseFundBlock,
  BaseLocationAndStatusContent,
  BaseManagerSectionContent,
  resolveBaseManagersView,
} from './BaseOverviewTab';
import {
  BaseResidentsSection,
  computeResidentsSummary,
} from './BaseResidentsSection';
import {
  BaseSection,
  type BaseSectionPrefs,
  readBaseSectionPrefs,
  writeBaseSectionPrefs,
} from './BaseSection';
import { TakeoverStatusLine } from './TakeoverStatusLine';

registerBaseScreen(true);

export type BaseScreenSectionId =
  | 'active_ops'
  | 'manager'
  | 'history'
  | 'buffs'
  | 'events'
  | 'fund'
  | 'overview_info'
  | 'residents'
  | 'forces'
  | 'civil_force'
  | 'gear_stock'
  | 'buildings'
  | 'actions'
  | 'log';

type BaseLogFilterId = 'all' | 'battle' | 'takeover' | 'auto' | 'building';

const BASE_LOG_FILTERS: readonly BaseLogFilterId[] = [
  'all',
  'battle',
  'takeover',
  'auto',
  'building',
];

function matchesBaseLogFilter(
  entry: WorldNewsEntry,
  filter: BaseLogFilterId
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'battle':
      return (
        entry.kind === 'skirmish' ||
        entry.kind === 'raid' ||
        entry.kind === 'guardian_killed'
      );
    case 'takeover':
      return entry.kind === 'takeover' || entry.kind === 'capture';
    case 'auto':
      return (
        entry.kind === 'mission' ||
        entry.kind === 'managers' ||
        Boolean(entry.params?.auto)
      );
    case 'building':
      return entry.kind === 'building';
  }
}

const DEFAULT_OPEN_SECTION_IDS: ReadonlySet<BaseScreenSectionId> = new Set<BaseScreenSectionId>([
  'active_ops',
]);

/** Jump bar: one tap opens one topic and closes the others, so the page stays short. */
const BASE_TOPICS: ReadonlyArray<{
  id: 'ops' | 'forces' | 'buildings' | 'money' | 'orders' | 'news';
  Icon: LucideIcon;
  cls: string;
  main: BaseScreenSectionId;
}> = [
  { id: 'ops', Icon: Swords, cls: 'text-amber-300', main: 'active_ops' },
  { id: 'forces', Icon: Shield, cls: 'text-sky-300', main: 'forces' },
  { id: 'buildings', Icon: Building2, cls: 'text-emerald-300', main: 'buildings' },
  { id: 'money', Icon: Coins, cls: 'text-yellow-300', main: 'fund' },
  { id: 'orders', Icon: ClipboardList, cls: 'text-indigo-300', main: 'actions' },
  { id: 'news', Icon: Newspaper, cls: 'text-rose-300', main: 'log' },
];

const TRAIT_NUMERIC_EFFECT_KEYS: readonly (keyof Omit<
  BaseLifeTraitEffects,
  'hiddenFromIntel'
>)[] = [
  'defPct',
  'enemyShipPct',
  'pirateMult',
  'incomePct',
  'supplyDecayPct',
  'popGrowthPct',
  'attractionPct',
  'repairSpeedPct',
  'chiVienPct',
  'tensionRatePct',
  'shieldPctBoth',
  'siegeShieldRegenPct',
  'garrisonCapPlus',
];

function formatTraitEffectLines(
  effects: BaseLifeTraitEffects,
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string[] {
  const lines: string[] = [];
  for (const key of TRAIT_NUMERIC_EFFECT_KEYS) {
    const val = effects[key];
    if (typeof val !== 'number' || !Number.isFinite(val) || val === 0) continue;
    const label = t(`admin.baselife.traits.eff.${key}` as TranslationKey);
    if (key === 'pirateMult') {
      lines.push(`${label}: ${val}x`);
    } else if (key === 'garrisonCapPlus') {
      lines.push(`${label}: ${val > 0 ? `+${val}` : val}`);
    } else {
      lines.push(`${label}: ${val > 0 ? `+${val}` : val}%`);
    }
  }
  if (effects.hiddenFromIntel) {
    lines.push(t('admin.baselife.traits.hiddenFromIntel'));
  }
  return lines;
}

export function BaseScreen() {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const screen = useGameStore((s) => s.screen);
  const activeTab = useGameStore((s) => s.activeTab);
  const openBaseScreenId = useGameStore((s) => s.openBaseScreenId);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const [sectionPrefs, setSectionPrefs] = useState<BaseSectionPrefs>(() =>
    readBaseSectionPrefs()
  );
  const [openTraitId, setOpenTraitId] = useState<string | null>(null);
  const [showAllBuildings, setShowAllBuildings] = useState(false);
  const [logFilter, setLogFilter] = useState<BaseLogFilterId>('all');

  useEffect(() => {
    registerBaseScreen(true);
  }, []);

  const sector = openBaseScreenId ? getMapNodeById(openBaseScreenId) : undefined;
  const baseState = sector ? pilot.baseStates[sector.id] : undefined;
  const life = baseState?.life;
  const isAlliedWithLife = Boolean(
    sector && baseState && baseState.faction === 'allied' && life
  );
  const isMapActive = screen === 'HANGAR' && activeTab === 'map';
  const isValidOpen = Boolean(openBaseScreenId && isMapActive && isAlliedWithLife);

  useEffect(() => {
    if (openBaseScreenId !== null && !isValidOpen) {
      openBaseScreen(null);
    }
  }, [openBaseScreenId, isValidOpen, openBaseScreen]);

  useEffect(() => {
    setOpenTraitId(null);
    setShowAllBuildings(false);
    setLogFilter('all');
  }, [openBaseScreenId]);

  useEffect(() => {
    if (!isValidOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        openBaseScreen(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isValidOpen, openBaseScreen]);

  const baseLifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig.baseLife),
    [adminConfig.baseLife]
  );

  if (!isValidOpen || !sector || !baseState || !life) {
    return null;
  }

  const completedBuildings = life.buildings
    .filter((b) => b.level > 0)
    .map((b) => ({ id: b.id, level: b.level, prebuilt: b.prebuilt }));

  const mods = getBaseModifiers(
    {
      baseType: sector.baseType,
      tier: life.tier,
      traits: life.traits,
      buildings: completedBuildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
    },
    baseLifeCfg
  );

  const tierIndex = Math.max(
    0,
    Math.min(baseLifeCfg.tiers.length - 1, mods.effectiveTier - 1)
  );
  const tierRow = baseLifeCfg.tiers[tierIndex] ?? baseLifeCfg.tiers[0];
  const tierName = lang === 'en' ? tierRow?.nameEn ?? '' : tierRow?.nameVi ?? '';
  const tierStars = '★'.repeat(Math.max(1, mods.effectiveTier));
  const tierText = `${tierStars} ${t('baseScreen.tierBadge', {
    tier: mods.effectiveTier,
    name: tierName,
  })}`;

  const baseLevel = getBaseLevel(life);
  const baseMk = getBaseMk(life, sector.baseType);
  const baseTypeRow = getBaseTypeRow(
    sector.baseType,
    adminConfig?.baseTypes,
    sector.baseTypeVariant
  );
  const baseTypeLabel = lang === 'en' ? baseTypeRow.nameEn : baseTypeRow.nameVi;
  const mkLabel = formatMkLabel(baseMk);

  const safeScore = Math.max(0, Math.min(100, Math.round(life.score)));
  const { band } = getSecurityBand(safeScore, baseLifeCfg);
  const bandLabel = lang === 'en' ? band.labelEn : band.labelVi;

  const siegeCfg = sanitizeBaseSiegeConfig(adminConfig.baseSiege);
  const siege = getBaseSiege(baseState, sector.baseType, siegeCfg);
  const siegePct = getSiegePct(siege);

  const traitTable =
    baseLifeCfg.traits.table.length > 0
      ? baseLifeCfg.traits.table
      : DEFAULT_BASE_TRAITS;
  const traitMap = new Map<string, BaseLifeTraitDef>(
    traitTable.map((tr) => [tr.id, tr])
  );
  const resolvedTraits = life.traits
    .map((id) => traitMap.get(id))
    .filter((tr): tr is BaseLifeTraitDef => Boolean(tr));

  const activeTrait = openTraitId ? traitMap.get(openTraitId) ?? null : null;
  const activeTraitLines = activeTrait
    ? formatTraitEffectLines(activeTrait.effects, t)
    : [];

  // Active ops detection (conditional section when any)
  const rawWorldDay =
    typeof pilot.worldClock?.worldDay === 'number' &&
    Number.isFinite(pilot.worldClock.worldDay)
      ? Math.max(0, pilot.worldClock.worldDay)
      : 0;
  const autoMissionsCfg = sanitizeAutoMissionsConfig(adminConfig.autoMissions);
  const autoOrders = sanitizeBaseAutoOrders(baseState.autoOrders, autoMissionsCfg);
  const activeAutoCount = autoMissionsCfg.switchOn
    ? (['patrol', 'pirate'] as const).filter((k) => autoOrders[k].on).length
    : 0;
  const hasPirateIncident = (pilot.pirateIncidents ?? []).some(
    (p) => p.nodeId === sector.id
  );
  const raidMonths =
    typeof baseState.attackCountdownMonths === 'number' &&
    baseState.attackCountdownMonths > 0
      ? Math.ceil(baseState.attackCountdownMonths)
      : 0;
  const buildingCatalog =
    baseLifeCfg.buildings.catalog.length > 0
      ? baseLifeCfg.buildings.catalog
      : DEFAULT_BASE_BUILDINGS;
  const buildingCatalogMap = new Map(buildingCatalog.map((d) => [d.id, d]));
  const inProgressBuildings = life.buildings
    .filter((b) => b.doneDay !== null && b.doneDay !== undefined)
    .sort((a, b) => (a.doneDay ?? 0) - (b.doneDay ?? 0));
  const runningAutoRunsCount = (pilot.autoRuns ?? []).filter(
    (r) => r.sectorId === sector.id && r.round < r.rounds
  ).length;
  const activeOpsItems: string[] = [];
  if (baseState.underAttack) {
    activeOpsItems.push(t('baseScreen.v2.activeOps.underAttack'));
  }
  if (hasPirateIncident) {
    activeOpsItems.push(t('baseScreen.v2.activeOps.pirate'));
  }
  if (raidMonths > 0) {
    activeOpsItems.push(
      t('baseScreen.v2.activeOps.raidCountdown', { months: raidMonths })
    );
  }
  if (activeAutoCount > 0) {
    activeOpsItems.push(
      t('baseScreen.v2.activeOps.autoCount', { count: activeAutoCount })
    );
  }
  if (runningAutoRunsCount > 0) {
    activeOpsItems.push(
      t('baseScreen.v2.ops.runningAutoHeading', { count: runningAutoRunsCount })
    );
  }
  if (inProgressBuildings.length > 0) {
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
    activeOpsItems.push(
      inProgressBuildings.length > 1
        ? t('baseScreen.buildings.multiRunningDuration', {
            count: inProgressBuildings.length,
            name: bName,
            duration,
          })
        : t('baseScreen.overview.summaryBuildingActive', {
            name: bName,
            duration,
          })
    );
  }
  const hasActiveOps = activeOpsItems.length > 0;
  const showActiveOpsSection = hasActiveOps || baseLifeCfg.switches.missions;

  // Manager summary
  const nationCfg = sanitizeNationConfig(adminConfig.nation);
  const showManagerLine = nationCfg.switches.managers;
  const baseManagers = showManagerLine
    ? resolveBaseManagersView(pilot, sector.id, nationCfg, lang)
    : [];
  const managerSummary = !showManagerLine
    ? t('baseScreen.v2.manager.switchOffNote')
    : baseManagers.length === 0
      ? t('baseScreen.v2.manager.deputySummary')
      : (() => {
          const primary = baseManagers[0];
          const domainLabel = t(
            `command.staff.stat.${primary.char.domain}` as TranslationKey
          );
          const buffText = t('baseScreen.v2.manager.buffCount', {
            count: primary.buffCount,
          });
          const extra =
            baseManagers.length > 1 ? ` (+${baseManagers.length - 1})` : '';
          return `${primary.char.name} · ${domainLabel} · ${buffText} · ${primary.char.personality}${extra}`;
        })();

  // History summary
  const historyDays = life.history?.days ?? [];
  const historySummary = formatBaseHistorySummary(historyDays, t);

  // Buffs summary (chips)
  const buffRows = getBaseBuffView(
    pilot,
    sector.id,
    lang,
    adminConfig.baseBuffs
  );
  const buffsSummary =
    buffRows.length === 0 ? (
      t('baseBuffs.empty')
    ) : (
      <span className="inline-flex flex-wrap items-center gap-1 min-w-0">
        {buffRows.slice(0, 3).map((row) => (
          <BaseBuffChip
            key={row.id}
            row={row}
            testId={`base-buff-summary-chip-${row.id}`}
          />
        ))}
        {buffRows.length > 3 && (
          <span className="text-xs text-slate-400 font-mono-nums">
            {t('baseScreen.v2.buffs.moreChips', { count: buffRows.length - 3 })}
          </span>
        )}
      </span>
    );

  // Fund summary
  const totalMonthly = computeBaseLifeMonthlyCredits(
    sector,
    baseState,
    baseLifeCfg
  );
  const splitBase = Math.max(0, Math.round(baseLifeCfg.economy.splitBasePct));
  const projectedBaseShare = Math.round((totalMonthly * splitBase) / 100);
  const historyMonths = life.history?.months ?? [];
  const netMonthlyCr =
    historyMonths.length > 0
      ? historyMonths[historyMonths.length - 1].crIn -
        historyMonths[historyMonths.length - 1].crOut
      : projectedBaseShare;
  const fundSummary = formatBaseFundSummary(life.fund, netMonthlyCr, locale, t);

  // Overview info summary
  const safeSupply = Math.max(0, Math.min(100, Math.round(life.supply)));
  const baseNewsCount = (pilot.worldNews ?? []).filter(
    (entry) => entry.sectorId === sector.id || entry.otherId === sector.id
  ).length;
  const overviewInfoSummary = t('baseScreen.v2.overviewInfo.summary', {
    score: safeScore,
    supply: safeSupply,
    newsCount: Math.min(5, baseNewsCount),
  });

  // Residents summary
  const residentsSummary = computeResidentsSummary(
    sector,
    baseState,
    life,
    adminConfig,
    Math.floor(rawWorldDay),
    lang,
    t
  );

  // Forces pool summary
  const forcesPool = computeForcesPoolSummary(
    sector,
    life,
    Math.floor(rawWorldDay),
    adminConfig
  );
  const forcesSummary = t('baseScreen.v2.forces.summary', {
    ready: forcesPool.ready,
    mission: forcesPool.mission,
    repair: forcesPool.repairing,
    spare: forcesPool.spare,
  });

  const gearWh = getBaseGearWarehouseStatus(pilot, sector.id, adminConfig);
  const gearStockTitle = t('gearMarket.base.title', {
    used: gearWh.used.toLocaleString(locale),
    cap: gearWh.capacity.toLocaleString(locale),
  });
  const gearStockSummary = `${t('gearMarket.base.reservedLabel')}: ${gearWh.reservedTotal} · ${t('gearMarket.base.forSaleLabel')}: ${gearWh.offeredTotal}`;

  const baseEventsPreview = getActiveEventEffects(pilot, adminConfig, {
    worldDay: Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0)),
    faction: 'allied',
    sectorId: sector.id,
    lang,
    includeEnemy: false,
  });
  const baseEventsSummary =
    baseEventsPreview.events.length > 0
      ? baseEventsPreview.events.map((e) => e.name).join(' · ')
      : t('event3.baseNone');

  const visibleSectionIds: BaseScreenSectionId[] = [
    ...(showActiveOpsSection ? (['active_ops'] as const) : []),
    'manager',
    'history',
    'buffs',
    'events',
    'fund',
    'overview_info',
    'residents',
    'forces',
    'gear_stock',
    'buildings',
    'actions',
    'log',
  ];

  // Base log entries sorted newest first
  const allBaseLogsNewest = (pilot.worldNews ?? [])
    .map((entry, idx) => ({ entry, idx }))
    .filter(
      ({ entry }) =>
        entry.sectorId === sector.id || entry.otherId === sector.id
    )
    .sort((a, b) => {
      if (b.entry.day !== a.entry.day) return b.entry.day - a.entry.day;
      return b.idx - a.idx;
    })
    .map(({ entry }) => entry);
  const filteredBaseLogs = allBaseLogsNewest.filter((entry) =>
    matchesBaseLogFilter(entry, logFilter)
  );

  const isSectionOpen = (id: BaseScreenSectionId): boolean => {
    const saved = sectionPrefs[id];
    if (typeof saved === 'boolean') return saved;
    return DEFAULT_OPEN_SECTION_IDS.has(id);
  };

  const handleToggleSection = (id: BaseScreenSectionId) => {
    setSectionPrefs((prev) => {
      const current =
        typeof prev[id] === 'boolean'
          ? prev[id]
          : DEFAULT_OPEN_SECTION_IDS.has(id);
      const next: BaseSectionPrefs = { ...prev, [id]: !current };
      writeBaseSectionPrefs(next);
      return next;
    });
  };

  const handleJump = (main: BaseScreenSectionId) => {
    const next: BaseSectionPrefs = {};
    for (const id of visibleSectionIds) next[id] = id === main;
    writeBaseSectionPrefs(next);
    setSectionPrefs(next);
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-testid="base-section-toggle-${main}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'start' });
      }
    });
  };

  const handleCollapseAll = () => {
    setSectionPrefs((prev) => {
      const next: BaseSectionPrefs = { ...prev };
      for (const id of visibleSectionIds) {
        next[id] = false;
      }
      writeBaseSectionPrefs(next);
      return next;
    });
  };

  const handleExpandAll = () => {
    setSectionPrefs((prev) => {
      const next: BaseSectionPrefs = { ...prev };
      for (const id of visibleSectionIds) {
        next[id] = true;
      }
      writeBaseSectionPrefs(next);
      return next;
    });
  };

  return (
    <div
      data-testid="base-screen-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={getSectorName(lang, sector.id)}
      className="fixed inset-0 z-50 bg-[#080C12] text-slate-100 flex flex-col overflow-hidden"
    >
      {/* Fixed Header */}
      <header
        data-testid="base-screen-header"
        className="shrink-0 max-h-[48vh] overflow-y-auto border-b border-slate-800 bg-[#0D1320] min-w-0"
      >
        <div className="max-w-6xl mx-auto w-full min-w-0 px-3 sm:px-6 py-2.5 space-y-2">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 min-w-0">
            {/* Name · Type · MK · Level · Faction text */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <button data-tone="move"
                type="button"
                data-testid="base-screen-back-btn"
                onClick={() => openBaseScreen(null)}
                className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-semibold inline-flex items-center shrink-0 cursor-pointer"
              >
                {t('baseScreen.backToMap')}
              </button>

              <h1
                data-testid="base-screen-title"
                className="text-base sm:text-lg font-bold text-slate-100 truncate min-w-0"
              >
                {getSectorName(lang, sector.id)}
              </h1>

              <span
                data-testid="base-screen-size"
                className="text-xs text-slate-300 font-medium font-mono-nums break-words min-w-0"
              >
                <span data-testid="base-screen-basetype">{baseTypeLabel}</span> ·{' '}
                {mkLabel} · {t('base.levelLabel', { level: baseLevel })}
              </span>

              <span
                data-testid="base-screen-tier"
                className="text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0"
              >
                {tierText}
              </span>

              <span
                data-testid="base-screen-faction"
                className="text-xs font-medium text-sky-300 break-words"
              >
                {t('baseScreen.v2.factionAllied')}
              </span>
            </div>

            {/* Traits + Security chip */}
            <div className="flex flex-wrap items-center gap-2 min-w-0 lg:justify-end">
              {resolvedTraits.length > 0 && (
                <div
                  data-testid="base-screen-traits"
                  className="flex flex-wrap items-center gap-1.5 min-w-0"
                >
                  {resolvedTraits.map((trait) => {
                    const traitLabel =
                      lang === 'en' ? trait.nameEn : trait.nameVi;
                    const isOpen = openTraitId === trait.id;
                    return (
                      <button
                        key={trait.id}
                        type="button"
                        data-testid={`base-screen-trait-${trait.id}`}
                        aria-expanded={isOpen}
                        onClick={() =>
                          setOpenTraitId((prev) =>
                            prev === trait.id ? null : trait.id
                          )
                        }
                        className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1 rounded border text-xs font-medium cursor-pointer transition-colors ${
                          trait.positive
                            ? isOpen
                              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                              : 'border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200'
                            : isOpen
                              ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                              : 'border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200'
                        }`}
                      >
                        {traitLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              <span
                data-testid="base-screen-security-chip"
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-xs font-semibold text-slate-100 whitespace-nowrap shrink-0"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                  style={{ backgroundColor: band.colorHex }}
                />
                <span>
                  {bandLabel} ({safeScore}/100)
                </span>
              </span>
            </div>
          </div>

          {activeTrait && (
            <div
              role="tooltip"
              data-testid={`base-screen-trait-tooltip-${activeTrait.id}`}
              className="rounded border border-slate-700 bg-[#080C15] px-3 py-2 text-xs text-slate-200 space-y-1 min-w-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-100">
                  {lang === 'en' ? activeTrait.nameEn : activeTrait.nameVi}
                </span>
                <span
                  className={
                    activeTrait.positive
                      ? 'text-emerald-300 font-medium'
                      : 'text-rose-300 font-medium'
                  }
                >
                  {t(
                    activeTrait.positive
                      ? 'baseScreen.traitPolarity.positive'
                      : 'baseScreen.traitPolarity.negative'
                  )}
                </span>
              </div>
              {activeTraitLines.length === 0 ? (
                <p className="text-slate-400">
                  {t('baseScreen.traitNoEffects')}
                </p>
              ) : (
                <ul className="flex flex-wrap gap-x-3 gap-y-1 text-slate-300">
                  {activeTraitLines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Header HP & Shield bars with numbers and % */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5 min-w-0">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs min-w-0">
                <span className="font-medium text-amber-300 truncate">
                  {t('map.siege.hpLabel')}
                </span>
                <span
                  data-testid="base-header-hp-value"
                  className="font-mono-nums text-slate-200 font-semibold shrink-0"
                >
                  {siege.hp.toLocaleString(locale)} /{' '}
                  {siege.maxHp.toLocaleString(locale)} ({siegePct.hpPct}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  data-testid="base-header-hp-bar"
                  className="h-full bg-amber-500 transition-all"
                  style={{ width: `${siegePct.hpPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center justify-between gap-2 text-xs min-w-0">
                <span className="font-medium text-cyan-300 truncate">
                  {t('map.siege.shieldLabel')}
                </span>
                <span
                  data-testid="base-header-shield-value"
                  className="font-mono-nums text-slate-200 font-semibold shrink-0"
                >
                  {siege.shield.toLocaleString(locale)} /{' '}
                  {siege.maxShield.toLocaleString(locale)} ({siegePct.shieldPct}
                  %)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  data-testid="base-header-shield-bar"
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${siegePct.shieldPct}%` }}
                />
              </div>
            </div>
          </div>

          <TakeoverStatusLine
            sectorId={sector.id}
            showButton={true}
            className="pt-1.5 border-t border-slate-800/70"
            testId="base-screen-takeover-block"
          />
        </div>
      </header>

      <nav
        data-testid="base-jump-bar"
        className="shrink-0 border-b border-slate-800 bg-[#0B101A]"
      >
        <div className="max-w-6xl mx-auto px-2 sm:px-6 py-1.5 grid grid-cols-6 gap-1 sm:gap-2">
          {BASE_TOPICS.filter((x) => visibleSectionIds.includes(x.main)).map((x) => {
            const on = isSectionOpen(x.main);
            return (
              <button
                key={x.id}
                type="button"
                aria-pressed={on}
                data-testid={`base-jump-${x.id}`}
                onClick={() => handleJump(x.main)}
                className={`min-h-[48px] min-w-0 rounded border flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 cursor-pointer ${
                  on ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-slate-900/70'
                }`}
              >
                <x.Icon className={`w-4 h-4 shrink-0 ${x.cls}`} aria-hidden="true" />
                <span className="text-[11px] sm:text-sm font-semibold text-slate-100 whitespace-nowrap">
                  {t(`baseJump.${x.id}` as TranslationKey)}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Scrollable long page */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0">
        <div className="max-w-6xl mx-auto w-full min-w-0 px-3 sm:px-6 py-3 sm:py-4 space-y-2.5">
          {/* Collapse / Expand all toolbar */}
          <div
            data-testid="base-screen-toolbar"
            className="flex flex-wrap items-center justify-end gap-2 min-w-0"
          >
            <button data-tone="quiet"
              type="button"
              data-testid="base-screen-collapse-all"
              onClick={handleCollapseAll}
              className="min-h-[40px] px-3 rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="fold" gap />
              {t('baseScreen.v2.collapseAll')}
            </button>
            <button data-tone="quiet"
              type="button"
              data-testid="base-screen-expand-all"
              onClick={handleExpandAll}
              className="min-h-[40px] px-3 rounded-lg border border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
            ><BtnIcon n="fold" gap />
              {t('baseScreen.v2.expandAll')}
            </button>
          </div>

          {/* 1. Nhiệm vụ / trận đang chạy */}
          {showActiveOpsSection && (
            <BaseSection
              id="active_ops"
              title={t('baseScreen.v2.section.activeOps')}
              summary={
                activeOpsItems[0] ?? t('baseScreen.v2.ops.summaryNone')
              }
              isOpen={isSectionOpen('active_ops')}
              onToggle={() => handleToggleSection('active_ops')}
              tone={0}
            >
              <div className="space-y-3 min-w-0">
                {activeOpsItems.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-slate-200">
                    {activeOpsItems.map((line, i) => (
                      <li
                        key={i}
                        className="rounded border border-slate-800/80 bg-[#090E18] px-2.5 py-1.5 break-words"
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
                {baseLifeCfg.switches.missions && (
                  <BaseMissionsTab
                    sector={sector}
                    baseState={baseState}
                    life={life}
                    pilot={pilot}
                    adminConfig={adminConfig}
                  />
                )}
              </div>
            </BaseSection>
          )}

          {/* 2. Trưởng căn cứ */}
          <BaseSection
            id="manager"
            title={t('baseScreen.v2.section.manager')}
            summary={managerSummary}
            isOpen={isSectionOpen('manager')}
            onToggle={() => handleToggleSection('manager')}
            tone={1}
          >
            <BaseManagerSectionContent
              sector={sector}
              pilot={pilot}
              adminConfig={adminConfig}
              baseManagers={baseManagers}
              showManagerLine={showManagerLine}
            />
          </BaseSection>

          {/* 3. Diễn biến 30 ngày */}
          <BaseSection
            id="history"
            title={t('baseScreen.v2.section.history')}
            summary={historySummary}
            isOpen={isSectionOpen('history')}
            onToggle={() => handleToggleSection('history')}
            tone={2}
          >
            <BaseHistoryChart days={historyDays} lang={lang} />
          </BaseSection>

          {/* 4. Buff căn cứ */}
          <BaseSection
            id="buffs"
            title={t('baseScreen.v2.section.buffs')}
            summary={buffsSummary}
            isOpen={isSectionOpen('buffs')}
            onToggle={() => handleToggleSection('buffs')}
            tone={3}
          >
            <div data-testid="base-overview-buffs" className="min-w-0">
              <BaseBuffList
                rows={buffRows}
                areaEffects={getAreaEffectsAt(pilot, sector.id, adminConfig, lang)}
                showReason={true}
                compact
                emptyLabel={true}
                testId="base-overview-buffs-list"
              />
            </div>
          </BaseSection>

          {/* 4b. Sự kiện tại căn cứ */}
          <BaseSection
            id="events"
            title={t('event3.baseLineLabel').replace(/:$/, '')}
            summary={baseEventsSummary}
            isOpen={isSectionOpen('events')}
            onToggle={() => handleToggleSection('events')}
            tone={1}
          >
            <BaseEventsSection
              sectorId={sector.id}
              isAllied={baseState.faction === 'allied'}
            />
          </BaseSection>

          {/* 5. Quỹ căn cứ */}
          <BaseSection
            id="fund"
            title={t('baseScreen.v2.section.fund')}
            summary={fundSummary}
            isOpen={isSectionOpen('fund')}
            onToggle={() => handleToggleSection('fund')}
            tone={0}
          >
            <BaseFundBlock
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
              includeCharts={true}
            />
          </BaseSection>

          {/* 6. Vị trí, an ninh & tin tức */}
          <BaseSection
            id="overview_info"
            title={t('baseScreen.v2.section.overviewInfo')}
            summary={overviewInfoSummary}
            isOpen={isSectionOpen('overview_info')}
            onToggle={() => handleToggleSection('overview_info')}
            tone={1}
          >
            <BaseLocationAndStatusContent
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          </BaseSection>

          {/* 6b. Cư dân */}
          <BaseSection
            id="residents"
            title={t('baseScreen.v2.section.residents')}
            summary={residentsSummary}
            isOpen={isSectionOpen('residents')}
            onToggle={() => handleToggleSection('residents')}
            tone={2}
          >
            <BaseResidentsSection
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          </BaseSection>

          {/* 7. Lực lượng — default open */}
          <BaseSection
            id="forces"
            title={t('baseScreen.v2.section.forces')}
            summary={forcesSummary}
            isOpen={isSectionOpen('forces')}
            onToggle={() => handleToggleSection('forces')}
            tone={2}
          >
            <BaseForcesSection
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          </BaseSection>

          {/* 7a. Lực lượng dân sự */}
          <BaseSection
            id="civil_force"
            title={t('civilForce.base.title')}
            summary={`${getBaseFreelancers(life).contracted} · ${getBaseFreelancers(life).idle}`}
            isOpen={isSectionOpen('civil_force')}
            onToggle={() => handleToggleSection('civil_force')}
            tone={1}
          >
            <BaseCivilForceSection sectorId={sector.id} />
          </BaseSection>

          {/* 7b. Kho GEAR — used/cap */}
          <BaseSection
            id="gear_stock"
            title={gearStockTitle}
            summary={gearStockSummary}
            isOpen={isSectionOpen('gear_stock')}
            onToggle={() => handleToggleSection('gear_stock')}
            tone={1}
          >
            <BaseGearWarehouseSection sectorId={sector.id} hideHeader />
          </BaseSection>

          {/* 8. Công trình */}
          <BaseSection
            id="buildings"
            title={t('baseScreen.v2.section.buildings')}
            summary={`${usedBuildSlotsCount(life).toLocaleString(locale)}/${totalBuildSlotsLabel(life, baseLifeCfg, sector.baseType).toLocaleString(locale)}`}
            isOpen={isSectionOpen('buildings')}
            onToggle={() => handleToggleSection('buildings')}
            tone={3}
          >
            <div className="space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <ul
                  data-testid="base-buildings-summary-list"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full min-w-0"
                >
                  {buildingCatalog
                    .filter((def) =>
                      sector.baseType === 'capital'
                        ? !def.notForCapital
                        : !def.capitalOnly
                    )
                    .map((def) => {
                      const inst = life.buildings.find((b) => b.id === def.id);
                      const curLevel = inst?.level ?? 0;
                      const maxLevel = def.maxLevel;
                      const name = lang === 'en' ? def.nameEn : def.nameVi;
                      const isRunning =
                        inst?.doneDay !== null && inst?.doneDay !== undefined;
                      const nextLevel = Math.min(maxLevel, curLevel + 1);
                      const requiredMk = Math.max(
                        0,
                        Math.ceil(nextLevel / 3) - 1
                      );
                      const isMkLocked =
                        !isRunning && curLevel < maxLevel && requiredMk > baseMk;
                      let line: string;
                      if (isRunning && inst) {
                        const remDays = Math.max(
                          0,
                          (inst.doneDay ?? rawWorldDay) - rawWorldDay
                        );
                        line = t('baseScreen.v2.buildings.summaryLineActive', {
                          name,
                          level: curLevel,
                          max: maxLevel,
                          duration: formatWorldDuration(remDays, lang),
                        });
                      } else if (isMkLocked) {
                        line = t('baseScreen.v2.buildings.summaryLineLocked', {
                          name,
                          level: curLevel,
                          max: maxLevel,
                          mk: formatMkLabel(requiredMk),
                        });
                      } else {
                        line = t('baseScreen.v2.buildings.summaryLineOk', {
                          name,
                          level: curLevel,
                          max: maxLevel,
                        });
                      }
                      return (
                        <li
                          key={def.id}
                          data-testid={`base-building-summary-${def.id}`}
                          className={`rounded border px-2.5 py-1.5 text-xs font-mono-nums break-words ${
                            isRunning
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                              : isMkLocked
                                ? 'border-slate-800 bg-[#090E18] text-slate-400'
                                : 'border-slate-800 bg-[#090E18] text-slate-200'
                          }`}
                        >
                          {line}
                        </li>
                      );
                    })}
                </ul>
                <button
                  type="button"
                  data-testid="base-buildings-toggle-all"
                  aria-expanded={showAllBuildings}
                  onClick={() => setShowAllBuildings((prev) => !prev)}
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-100 text-xs font-semibold cursor-pointer"
                ><BtnIcon n="fold" gap />
                  {t(
                    showAllBuildings
                      ? 'baseScreen.v2.buildings.hideAllBtn'
                      : 'baseScreen.v2.buildings.showAllBtn'
                  )}
                </button>
              </div>

              {showAllBuildings && (
                <div data-testid="base-buildings-full" className="pt-2 border-t border-slate-800/80 min-w-0">
                  <BaseBuildingsTab
                    sector={sector}
                    baseState={baseState}
                    life={life}
                    pilot={pilot}
                    adminConfig={adminConfig}
                  />
                </div>
              )}
            </div>
          </BaseSection>

          {/* 9. Hành động căn cứ / quốc gia */}
          <BaseSection
            id="actions"
            title={t('baseScreen.v2.section.actions')}
            summary={t('baseScreen.v2.actions.summary')}
            isOpen={isSectionOpen('actions')}
            onToggle={() => handleToggleSection('actions')}
            tone={0}
          >
            <BaseActionsSection
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
              onFocusOps={() => {
                setSectionPrefs((prev) => {
                  const next: BaseSectionPrefs = { ...prev, active_ops: true };
                  writeBaseSectionPrefs(next);
                  return next;
                });
              }}
            />
          </BaseSection>

          {/* 10. Log căn cứ */}
          <BaseSection
            id="log"
            title={t('baseScreen.v2.section.log')}
            summary={t('baseScreen.v2.log.summary', {
              count: allBaseLogsNewest.length,
            })}
            isOpen={isSectionOpen('log')}
            onToggle={() => handleToggleSection('log')}
            tone={1}
          >
            <div data-testid="base-log-section" className="space-y-3 min-w-0">
              <div
                data-testid="base-log-filters"
                className="flex flex-wrap gap-1.5 min-w-0"
              >
                {BASE_LOG_FILTERS.map((filterId) => {
                  const active = logFilter === filterId;
                  return (
                    <button
                      key={filterId}
                      type="button"
                      aria-pressed={active}
                      data-testid={`base-log-filter-${filterId}`}
                      onClick={() => setLogFilter(filterId)}
                      className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded border text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'border-slate-300 bg-slate-800 text-slate-100'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      {t(`baseScreen.v2.log.filter.${filterId}` as TranslationKey)}
                    </button>
                  );
                })}
              </div>

              {filteredBaseLogs.length === 0 ? (
                <p
                  data-testid="base-log-empty"
                  className="text-xs text-slate-400"
                >
                  {t('baseScreen.v2.log.empty')}
                </p>
              ) : (
                <ul
                  data-testid="base-log-list"
                  className="space-y-1.5 min-w-0"
                >
                  {filteredBaseLogs.map((entry, idx) => (
                    <li
                      key={`${entry.day}-${entry.kind}-${entry.sectorId}-${idx}`}
                      data-testid={`base-log-item-${idx}`}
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
          </BaseSection>
        </div>
      </main>
    </div>
  );
}

function usedBuildSlotsCount(life: NonNullable<BaseScreenLifeArg>): number {
  return getUsedBuildSlots(life);
}

function totalBuildSlotsLabel(
  life: NonNullable<BaseScreenLifeArg>,
  cfg: ReturnType<typeof sanitizeBaseLifeConfig>,
  baseType: Parameters<typeof getBaseMk>[1]
): number {
  return getBaseBuildSlots(life, baseType ?? 'outpost', cfg);
}

type BaseScreenLifeArg =
  ReturnType<typeof useGameStore.getState>['pilot']['baseStates'][string]['life'];
