import { BtnIcon } from '../BtnIcon';
import { type ReactNode, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { getBaseJobsView } from '../../engine/baseJobs';
import { getSecurityBand } from '../../engine/baseLife';
import {
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeJobsConfig,
} from '../../engine/baseLifeConfig';
import { getBaseModifiers } from '../../engine/baseModifiers';
import { getBaseEffectivePopCap } from '../../engine/capitalScale';
import { canSeeIntel } from '../../engine/enemyFaction';
import { getBaseNmStorageCap } from '../../engine/nanoMaterial';
import { getSocialFundView } from '../../engine/refugeeCamp';
import {
  getHappinessView,
  getLoyaltyPct,
  type HappinessParts,
} from '../../engine/residentMood';
import { getBaseTransportFleetView } from '../../engine/transportFleets';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  BaseRuntimeState,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';
import {
  BaseNanoBlock,
  BaseRefugeeBlock,
  BaseSocialFundBlock,
} from './BaseResidentsEconomyBlocks';
import { BaseResidentsJobsBlock } from './BaseResidentsJobsBlock';
import { MarketExchangeDialog } from './MarketExchangeDialog';

const HAPPINESS_PART_KEYS: readonly (keyof HappinessParts)[] = [
  'base',
  'effects',
  'band',
  'underAttack',
  'supply',
  'tax',
  'unemployment',
  'unrest',
  'camp',
  'welfareBonus',
];

function computeResidentsMaxPop(
  sector: SectorDefinition,
  life: BaseLifeState,
  adminConfig: AdminConfig
): number {
  const cfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const completed = life.buildings
    .filter((b) => (b.doneDay === null || b.doneDay === undefined) && b.level > 0)
    .map((b) => ({ id: b.id, level: Math.max(1, Math.round(b.level)) }));
  const mods = getBaseModifiers(
    {
      baseType: sector.baseType,
      baseTypeVariant: sector.baseTypeVariant,
      tier: life.tier,
      traits: life.traits,
      buildings: completed,
      allBuildings: life.buildings,
      pop: life.pop,
      garrison: life.garrison,
      support: life.support,
      effects: life.effectRows,
      mkFloor: life.mkFloor,
      capitalScaled: life.capitalScaled,
    },
    cfg,
    adminConfig.baseTypes
  );
  return getBaseEffectivePopCap(life, sector.baseType, cfg, mods.popCapMultPct);
}

export function computeResidentsSummary(
  sector: SectorDefinition,
  baseState: BaseRuntimeState,
  life: BaseLifeState,
  adminConfig: AdminConfig,
  worldDay: number,
  lang: 'vi' | 'en',
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const cfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const maxPop = computeResidentsMaxPop(sector, life, adminConfig);
  const happiness = getHappinessView(life, sector.baseType, cfg, {
    faction: baseState.faction,
    underAttack: Boolean(baseState.underAttack),
    baseTypesCfg: adminConfig.baseTypes,
    baseTypeVariant: sector.baseTypeVariant,
  });
  const loyaltyPct = getLoyaltyPct(life, sector.baseType, cfg, {
    baseTypesCfg: adminConfig.baseTypes,
    baseTypeVariant: sector.baseTypeVariant,
  });
  const transportView = getBaseTransportFleetView(life, sector.baseType, cfg, worldDay);
  const jobsView = getBaseJobsView(life, sector.baseType, cfg, {
    transportCrews: transportView.crewUsed,
    happiness: happiness.value,
    outputMult: happiness.outputMult,
    baseTypesCfg: adminConfig.baseTypes,
    baseTypeVariant: sector.baseTypeVariant,
    maxPopOverride: maxPop,
  });

  return t('baseScreen.residents.summary', {
    pop: Math.max(0, Math.round(life.pop)).toLocaleString(locale),
    cap: Math.max(0, Math.round(maxPop)).toLocaleString(locale),
    happiness: Math.round(happiness.value).toLocaleString(locale),
    loyalty: Math.round(loyaltyPct).toLocaleString(locale),
    unemployment: Math.round(jobsView.unemploymentPct).toLocaleString(locale),
  });
}

function ResidentSubBlock({
  id,
  title,
  isOpen,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div
      data-testid={`residents-block-${id}`}
      className="rounded border border-slate-800/80 bg-[#090E18] min-w-0 max-w-full overflow-hidden"
    >
      <button
        type="button"
        data-testid={`residents-toggle-${id}`}
        aria-expanded={isOpen}
        onClick={onToggle}
        className="w-full min-h-[44px] px-3 py-2 flex items-center gap-2 text-left hover:bg-slate-800/40 transition-colors cursor-pointer min-w-0"
      >
        <span className="text-slate-400 shrink-0 inline-flex items-center" aria-hidden="true">
          {isOpen ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </span>
        <span className="text-xs font-semibold text-slate-100 break-words min-w-0">
          {title}
        </span>
      </button>
      {isOpen && (
        <div
          data-testid={`residents-body-${id}`}
          className="border-t border-slate-800/70 px-3 py-2.5 space-y-2 text-xs text-slate-200 min-w-0"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export interface BaseResidentsSectionProps {
  sector: SectorDefinition;
  baseState: BaseRuntimeState;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
  isEnemy?: boolean;
  intelLevel?: number;
}

export function BaseResidentsSection({
  sector,
  baseState,
  life,
  pilot,
  adminConfig,
  isEnemy = false,
  intelLevel = 0,
}: BaseResidentsSectionProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const setBaseWelfare = useGameStore((s) => s.setBaseWelfare);
  const setBaseWelfareAuto = useGameStore((s) => s.setBaseWelfareAuto);

  const [openBlocks, setOpenBlocks] = useState<Record<string, boolean>>({
    pop: true,
    jobs: true,
  });
  const [marketOpen, setMarketOpen] = useState(false);

  const baseLifeCfg = useMemo(
    () => sanitizeBaseLifeConfig(adminConfig.baseLife),
    [adminConfig.baseLife]
  );
  const jobsCfg = useMemo(
    () => sanitizeBaseLifeJobsConfig(baseLifeCfg.jobs),
    [baseLifeCfg.jobs]
  );
  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const toggleBlock = (id: string) =>
    setOpenBlocks((prev) => ({ ...prev, [id]: !prev[id] }));

  // Enemy base read-only view gated by existing intelLevel (zero interactive controls)
  if (isEnemy || baseState.faction === 'hostile') {
    const showSecurity = canSeeIntel('baseSecurity', intelLevel, adminConfig);
    const showBuildings = canSeeIntel('baseBuildings', intelLevel, adminConfig);
    const enemyScore = Math.max(0, Math.min(100, Math.round(100 - life.score)));
    const { band } = getSecurityBand(enemyScore, baseLifeCfg);
    const bandLabel = lang === 'en' ? band.labelEn : band.labelVi;
    const completedCount = life.buildings.filter((b) => b.level > 0).length;

    return (
      <div
        data-testid="residents-enemy-readonly"
        className="space-y-2 text-xs text-slate-300 min-w-0"
      >
        <p className="text-slate-400 break-words">
          {t('baseScreen.residents.enemyNote', { level: intelLevel })}
        </p>
        {showSecurity && (
          <p data-testid="residents-enemy-security" className="font-mono-nums">
            {t('baseScreen.residents.enemySecurity', { band: bandLabel, score: enemyScore })}
          </p>
        )}
        {showBuildings && (
          <p data-testid="residents-enemy-buildings" className="font-mono-nums">
            {t('baseScreen.residents.enemyBuildings', { count: completedCount })}
          </p>
        )}
        {!showSecurity && !showBuildings && (
          <p className="text-slate-500">{t('baseScreen.residents.enemyNoIntel')}</p>
        )}
      </div>
    );
  }

  const maxPop = computeResidentsMaxPop(sector, life, adminConfig);
  const happinessView = getHappinessView(life, sector.baseType, baseLifeCfg, {
    faction: baseState.faction,
    underAttack: Boolean(baseState.underAttack),
    baseTypesCfg: adminConfig.baseTypes,
    baseTypeVariant: sector.baseTypeVariant,
  });
  const loyaltyPct = getLoyaltyPct(life, sector.baseType, baseLifeCfg, {
    baseTypesCfg: adminConfig.baseTypes,
    baseTypeVariant: sector.baseTypeVariant,
  });
  const transportView = getBaseTransportFleetView(
    life,
    sector.baseType,
    baseLifeCfg,
    worldDay
  );
  const jobsView = getBaseJobsView(life, sector.baseType, baseLifeCfg, {
    transportCrews: transportView.crewUsed,
    happiness: happinessView.value,
    outputMult: happinessView.outputMult,
    baseTypesCfg: adminConfig.baseTypes,
    baseTypeVariant: sector.baseTypeVariant,
    maxPopOverride: maxPop,
  });
  const socialView = getSocialFundView(life, baseLifeCfg, {
    taxIncome: jobsView.taxIncome,
    loyaltyPct,
  });
  const nmCap = getBaseNmStorageCap(
    life,
    sector.baseType,
    baseLifeCfg,
    adminConfig.baseTypes,
    sector.baseTypeVariant
  );
  const nmStock = Math.max(0, Math.floor(life.nmStock ?? 0));
  const nmMined = Math.max(0, Math.floor(life.lastNmMonth?.mined ?? 0));
  const lastPop = life.lastPopMonth;
  const welfareManual = life.welfareManual === true;
  const newcomers = Array.isArray(life.cohorts)
    ? life.cohorts.reduce((sum, v) => sum + (v > 0 ? Math.floor(v) : 0), 0)
    : 0;
  const nonZeroHappinessParts = HAPPINESS_PART_KEYS.map((key) => ({
    key,
    val: happinessView.parts[key],
  })).filter((p) => Math.abs(p.val) >= 0.05);

  return (
    <div data-testid="base-residents-section" className="space-y-2 min-w-0">
      <ResidentSubBlock
        id="pop"
        title={t('baseScreen.residents.block.pop')}
        isOpen={Boolean(openBlocks.pop)}
        onToggle={() => toggleBlock('pop')}
      >
        <p className="font-mono-nums">
          {t('baseScreen.residents.pop.current', {
            pop: Math.max(0, Math.round(life.pop)).toLocaleString(locale),
            cap: Math.max(0, Math.round(maxPop)).toLocaleString(locale),
          })}
        </p>
        {lastPop ? (
          <p className="font-mono-nums text-slate-300 break-words">
            {t('baseScreen.residents.pop.lastMonth', {
              born: Math.max(0, Math.round(lastPop.born)).toLocaleString(locale),
              died: Math.max(0, Math.round(lastPop.died)).toLocaleString(locale),
              arrived: Math.max(
                0,
                Math.round(lastPop.arrived + (lastPop.refugeesIn ?? 0) + (lastPop.movedIn ?? 0))
              ).toLocaleString(locale),
              left: Math.max(
                0,
                Math.round(lastPop.left + (lastPop.movedOut ?? 0))
              ).toLocaleString(locale),
            })}
          </p>
        ) : (
          <p className="text-slate-400">{t('baseScreen.residents.pop.noMonth')}</p>
        )}
      </ResidentSubBlock>

      <ResidentSubBlock
        id="jobs"
        title={t('baseScreen.residents.block.jobs')}
        isOpen={Boolean(openBlocks.jobs)}
        onToggle={() => toggleBlock('jobs')}
      >
        <BaseResidentsJobsBlock
          sectorId={sector.id}
          baseLifeCfg={baseLifeCfg}
          jobsView={jobsView}
        />
      </ResidentSubBlock>

      <ResidentSubBlock
        id="welfare"
        title={t('baseScreen.residents.block.welfare')}
        isOpen={Boolean(openBlocks.welfare)}
        onToggle={() => toggleBlock('welfare')}
      >
        <p className="font-mono-nums">
          {t('baseScreen.residents.welfare.level', {
            pct: Math.round(jobsView.welfareLevelPct),
            mode: t(welfareManual ? 'baseScreen.residents.mode.manual' : 'baseScreen.residents.mode.auto'),
          })}
        </p>
        <p className="font-mono-nums text-slate-300">
          {t('baseScreen.residents.welfare.cost', {
            cost: Math.round(jobsView.welfareCost).toLocaleString(locale),
          })}
        </p>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <input
            type="range"
            min={0}
            max={jobsCfg.welfare.maxLevelPct}
            step={10}
            value={Math.round(jobsView.welfareLevelPct)}
            aria-label={t('baseScreen.residents.welfare.sliderLabel')}
            data-testid="residents-welfare-slider"
            onChange={(e) => setBaseWelfare(sector.id, Number(e.target.value))}
            className="flex-1 min-w-0 min-h-[44px] accent-teal-400 cursor-pointer"
          />
          <button data-tone="auto"
            type="button"
            data-testid="residents-welfare-auto-btn"
            disabled={!welfareManual}
            onClick={() => setBaseWelfareAuto(sector.id)}
            className="min-h-[44px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
          ><BtnIcon n="auto" gap />
            {t('baseScreen.residents.welfare.setAutoBtn')}
          </button>
        </div>
      </ResidentSubBlock>

      <ResidentSubBlock
        id="transport"
        title={t('baseScreen.residents.block.transport')}
        isOpen={Boolean(openBlocks.transport)}
        onToggle={() => toggleBlock('transport')}
      >
        {!transportView.enabled ? (
          <p className="text-slate-400">{t('baseScreen.residents.transport.disabled')}</p>
        ) : (
          <div className="space-y-1 font-mono-nums break-words">
            <p>
              {t('baseScreen.residents.transport.counts', {
                total: transportView.totalFleets.toLocaleString(locale),
                active: transportView.activeFleets.toLocaleString(locale),
                busy: transportView.busyFleets.toLocaleString(locale),
                idle: transportView.idleFleets.toLocaleString(locale),
                uncrewed: transportView.uncrewedFleets.toLocaleString(locale),
              })}
            </p>
            <p className="text-slate-300">
              {t('baseScreen.residents.transport.crew', {
                used: transportView.crewUsed.toLocaleString(locale),
                pool: transportView.freeCrewPool.toLocaleString(locale),
                perFleet: transportView.crewPerFleet.toLocaleString(locale),
              })}
            </p>
            {(transportView.isLogistics || transportView.isRelayHub) && (
              <p className="text-slate-300 font-sans">
                {[
                  transportView.isLogistics ? t('baseScreen.residents.transport.roleLogistics') : null,
                  transportView.isRelayHub ? t('baseScreen.residents.transport.roleRelay') : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            {transportView.idleReason && (
              <p className="text-amber-300 font-sans">
                {t('baseScreen.residents.transport.idleReason', { reason: transportView.idleReason })}
              </p>
            )}
          </div>
        )}
      </ResidentSubBlock>

      <ResidentSubBlock
        id="happiness"
        title={t('baseScreen.residents.block.happiness')}
        isOpen={Boolean(openBlocks.happiness)}
        onToggle={() => toggleBlock('happiness')}
      >
        <p className="font-mono-nums break-words">
          {t('baseScreen.residents.happiness.main', {
            value: Math.round(happinessView.value).toLocaleString(locale),
            target: Math.round(happinessView.target).toLocaleString(locale),
            status: t(`baseScreen.residents.happiness.status.${happinessView.status}` as TranslationKey),
            mult: Math.round(happinessView.outputMult * 100),
          })}
        </p>
        {nonZeroHappinessParts.length === 0 ? (
          <p className="text-slate-400">{t('baseScreen.residents.happiness.noReasons')}</p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 font-mono-nums">
            {nonZeroHappinessParts.map(({ key, val }) => {
              const rounded = Math.round(val * 10) / 10;
              return (
                <li
                  key={key}
                  className="flex items-center justify-between gap-2 rounded border border-slate-800/70 bg-[#0C121D] px-2.5 py-1.5"
                >
                  <span className="font-sans text-slate-300">
                    {t(`baseScreen.residents.happiness.part.${key}` as TranslationKey)}
                  </span>
                  <span className="text-slate-100 font-semibold">
                    {rounded > 0 ? `+${rounded}` : `${rounded}`}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </ResidentSubBlock>

      <ResidentSubBlock
        id="loyalty"
        title={t('baseScreen.residents.block.loyalty')}
        isOpen={Boolean(openBlocks.loyalty)}
        onToggle={() => toggleBlock('loyalty')}
      >
        <p className="font-mono-nums font-semibold">
          {t('baseScreen.residents.loyalty.main', {
            pct: Math.round(loyaltyPct).toLocaleString(locale),
          })}
        </p>
        <p className="font-mono-nums text-slate-300 break-words">
          {t('baseScreen.residents.loyalty.breakdown', {
            settled: Math.max(0, Math.round(life.settled ?? 0)).toLocaleString(locale),
            newcomers: newcomers.toLocaleString(locale),
            unrest: Math.max(0, Math.round(life.unrest ?? 0)).toLocaleString(locale),
          })}
        </p>
      </ResidentSubBlock>

      <ResidentSubBlock
        id="refugee"
        title={t('baseScreen.residents.block.refugee')}
        isOpen={Boolean(openBlocks.refugee)}
        onToggle={() => toggleBlock('refugee')}
      >
        <BaseRefugeeBlock
          sectorId={sector.id}
          life={life}
          maxPop={maxPop}
          baseLifeCfg={baseLifeCfg}
          socialView={socialView}
        />
      </ResidentSubBlock>

      <ResidentSubBlock
        id="social"
        title={t('baseScreen.residents.block.social')}
        isOpen={Boolean(openBlocks.social)}
        onToggle={() => toggleBlock('social')}
      >
        <BaseSocialFundBlock
          sectorId={sector.id}
          socialView={socialView}
          loyaltyPct={loyaltyPct}
          happiness={happinessView.value}
        />
      </ResidentSubBlock>

      <ResidentSubBlock
        id="nano"
        title={t('baseScreen.residents.block.nano')}
        isOpen={Boolean(openBlocks.nano)}
        onToggle={() => toggleBlock('nano')}
      >
        <BaseNanoBlock
          enabled={Boolean(baseLifeCfg.nano?.enabled)}
          nmStock={nmStock}
          nmCap={nmCap}
          nmMined={nmMined}
          onOpenMarket={() => setMarketOpen(true)}
        />
      </ResidentSubBlock>

      <MarketExchangeDialog
        isOpen={marketOpen}
        onClose={() => setMarketOpen(false)}
        sector={sector}
        life={life}
        pilot={pilot}
        adminConfig={adminConfig}
      />
    </div>
  );
}
