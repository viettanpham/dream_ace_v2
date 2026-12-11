import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_BASE_TRAITS } from '../../data/baseTraits';
import { getMapNodeById } from '../../data/maps';
import { getSecurityBand } from '../../engine/baseLife';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type { BaseLifeTraitDef, BaseLifeTraitEffects } from '../../types/game';
import { registerBaseScreen } from '../MapView';
import { BaseBuildingsTab } from './BaseBuildingsTab';
import { BaseForcesTab } from './BaseForcesTab';
import { BaseMissionsTab } from './BaseMissionsTab';
import { BaseOverviewTab } from './BaseOverviewTab';
import { TakeoverStatusLine } from './TakeoverStatusLine';

registerBaseScreen(true);

export type BaseScreenTabId = 'overview' | 'forces' | 'buildings' | 'missions';

interface BaseScreenTabConfig {
  id: BaseScreenTabId;
  labelKey: TranslationKey;
  hasContent: boolean;
}

const BASE_SCREEN_TABS: readonly BaseScreenTabConfig[] = [
  { id: 'overview', labelKey: 'baseScreen.tab.overview', hasContent: true },
  { id: 'forces', labelKey: 'baseScreen.tab.forces', hasContent: true },
  { id: 'buildings', labelKey: 'baseScreen.tab.buildings', hasContent: true },
  { id: 'missions', labelKey: 'baseScreen.tab.missions', hasContent: true },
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
  const screen = useGameStore((s) => s.screen);
  const activeTab = useGameStore((s) => s.activeTab);
  const openBaseScreenId = useGameStore((s) => s.openBaseScreenId);
  const openBaseScreen = useGameStore((s) => s.openBaseScreen);
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);

  const [activeSubTab, setActiveSubTab] = useState<BaseScreenTabId>('overview');
  const [openTraitId, setOpenTraitId] = useState<string | null>(null);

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

  // ITEM 3: auto-close when leaving map or when base stops being allied / loses life
  useEffect(() => {
    if (openBaseScreenId !== null && !isValidOpen) {
      openBaseScreen(null);
    }
  }, [openBaseScreenId, isValidOpen, openBaseScreen]);

  // Reset UI local states when switching/closing base
  useEffect(() => {
    setActiveSubTab('overview');
    setOpenTraitId(null);
  }, [openBaseScreenId]);

  // ITEM 1: Esc closes overlay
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

  useEffect(() => {
    if (activeSubTab === 'missions' && !baseLifeCfg.switches.missions) {
      setActiveSubTab('overview');
    }
  }, [activeSubTab, baseLifeCfg.switches.missions]);

  const visibleTabs = useMemo(
    () =>
      BASE_SCREEN_TABS.filter(
        (tab) =>
          tab.hasContent &&
          (tab.id !== 'missions' || baseLifeCfg.switches.missions)
      ),
    [baseLifeCfg.switches.missions]
  );

  if (!isValidOpen || !sector || !baseState || !life) {
    return null;
  }

  const completedBuildings = life.buildings
    .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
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

  const safeScore = Math.max(0, Math.min(100, Math.round(life.score)));
  const { band } = getSecurityBand(safeScore, baseLifeCfg);
  const bandLabel = lang === 'en' ? band.labelEn : band.labelVi;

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

  return (
    <div
      data-testid="base-screen-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={getSectorName(lang, sector.id)}
      className="fixed inset-0 z-50 bg-[#080C12] text-slate-100 overflow-y-auto overflow-x-hidden"
    >
      <div className="max-w-6xl mx-auto w-full min-w-0 px-3 sm:px-6 py-3 sm:py-5 space-y-4">
        {/* Header: PC 1 line, phone 2 lines */}
        <header
          data-testid="base-screen-header"
          className="rounded-lg border border-slate-800 bg-[#0D1320] px-3 sm:px-4 py-2.5 space-y-2 min-w-0"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 min-w-0">
            {/* Line 1 on phone, left cluster on PC */}
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-2.5 gap-y-1.5 min-w-0">
              <button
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
                data-testid="base-screen-tier"
                className="text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0"
              >
                {tierText}
              </span>

              <span
                data-testid="base-screen-basetype"
                className="text-xs text-slate-400 whitespace-nowrap shrink-0"
              >
                {t(`prestage.baseType.${sector.baseType}` as TranslationKey)}
              </span>
            </div>

            {/* Line 2 on phone, right cluster on PC */}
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

          {/* Tapped trait effects tooltip */}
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

          <TakeoverStatusLine
            sectorId={sector.id}
            showButton={true}
            className="pt-1.5 border-t border-slate-800/70"
            testId="base-screen-takeover-block"
          />
        </header>

        {/* Sub-tabs row */}
        <nav
          data-testid="base-screen-tabs"
          aria-label="Base sections"
          className="flex items-center gap-2 border-b border-slate-800 pb-2 overflow-x-auto min-w-0"
        >
          {visibleTabs.map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`base-screen-tab-${tab.id}`}
                aria-selected={active}
                onClick={() => setActiveSubTab(tab.id)}
                className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-teal-400/70 bg-teal-500/20 text-teal-100'
                    : 'border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-slate-300'
                }`}
              >
                {t(tab.labelKey)}
              </button>
            );
          })}
        </nav>

        {/* Active tab content */}
        <main className="min-w-0">
          {activeSubTab === 'overview' && (
            <BaseOverviewTab
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          )}
          {activeSubTab === 'forces' && (
            <BaseForcesTab
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          )}
          {activeSubTab === 'buildings' && (
            <BaseBuildingsTab
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          )}
          {activeSubTab === 'missions' && baseLifeCfg.switches.missions && (
            <BaseMissionsTab
              sector={sector}
              baseState={baseState}
              life={life}
              pilot={pilot}
              adminConfig={adminConfig}
            />
          )}
        </main>
      </div>
    </div>
  );
}
