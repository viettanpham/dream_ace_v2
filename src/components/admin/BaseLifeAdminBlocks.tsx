import { useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  computePopulationStep,
  computeSupplyStep,
} from '../../engine/baseLife';
import {
  cloneBaseLifeConfig,
  cloneBaseLifeTradeConfig,
  DEFAULT_BASE_LIFE_CAPITAL_SCALE,
  DEFAULT_BASE_LIFE_CONFIG,
  DEFAULT_BASE_LIFE_SECURITY_V2,
  DEFAULT_BASE_LIFE_TRADE_CONFIG,
  getTierPopCap,
  sanitizeAutoBuildAidConfig,
  sanitizeAutoBuildConfig,
  sanitizeAutoBuildPolicyConfig,
  sanitizeBaseLifeConfig,
  sanitizeBaseLifeTradeConfig,
  sanitizeBuildingsCrewsConfig,
  sanitizeCapitalScaleConfig,
  TRADE_MAX_NUMBER,
} from '../../engine/baseLifeConfig';
import { ALL_BASE_TYPES, formatMkLabel } from '../../engine/baseTypes';
import { getCapitalMkFloor, getCapitalMkMax } from '../../engine/capitalScale';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { AdminFieldHint } from './AdminFieldHint';
import { AdminSection } from './AdminSection';
import type {
  BaseLifeBuildingDef,
  BaseLifeCapitalScaleConfig,
  BaseLifeConfig,
  BaseLifePopSituationKey,
  BaseLifePopSituationRow,
  BaseLifeSecurityBand,
  BaseLifeSecurityJumpsConfig,
  BaseLifeSecurityV2Config,
  BaseLifeSwitchesConfig,
  BaseLifeTierConfig,
  BaseLifeTradeConfig,
  BaseLifeTraitDef,
  BaseLifeTraitEffects,
  BaseType,
} from '../../types/game';
import type { TranslationKey } from '../../i18n/en';

interface BaseLifeBlockProps {
  onFlash?: (msg: string) => void;
}

const SWITCH_KEYS: readonly (keyof BaseLifeSwitchesConfig)[] = [
  'life',
  'security',
  'clashes',
  'garrison',
  'chiVien',
  'economy',
  'buildings',
  'missions',
  'traits',
];

const BASE_TYPE_ORDER: readonly BaseType[] = [
  'outpost',
  'relay',
  'colony',
  'shipyard',
  'fortress',
  'capital',
];

const JUMP_KEYS: readonly (keyof BaseLifeSecurityJumpsConfig)[] = [
  'lostBattle',
  'unansweredRaid',
  'wonDefend',
  'patrolWin',
  'supplyDelivered',
  'skirmishWon',
  'skirmishLost',
];

function formatNum(val: number, lang: 'vi' | 'en', maxDecimals = 2): string {
  const rounded = Number(val.toFixed(maxDecimals));
  if (Number.isInteger(rounded)) {
    return rounded.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  }
  const str = String(rounded);
  return lang === 'vi' ? str.replace('.', ',') : str;
}

function formatSigned(val: number, lang: 'vi' | 'en', maxDecimals = 2): string {
  const rounded = Number(val.toFixed(maxDecimals));
  if (rounded > 0) return `+${formatNum(rounded, lang, maxDecimals)}`;
  if (rounded < 0) return `−${formatNum(Math.abs(rounded), lang, maxDecimals)}`;
  return '0';
}

interface LiveNumberInputProps {
  testId: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  onCommit: (nextVal: number) => void;
  className?: string;
  ariaLabel?: string;
}

function LiveNumberInput({
  testId,
  value,
  min,
  max,
  step = 1,
  integer = true,
  onCommit,
  className = 'w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100',
  ariaLabel,
}: LiveNumberInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const clampVal = (n: number): number => {
    let v = integer ? Math.round(n) : n;
    if (min !== undefined && v < min) v = min;
    if (max !== undefined && v > max) v = max;
    return v;
  };

  return (
    <input
      type="number"
      data-testid={testId}
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const trimmed = raw.trim();
        if (trimmed === '' || trimmed === '-') return;
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) return;
        onCommit(clampVal(parsed));
      }}
      onBlur={() => {
        const trimmed = draft.trim();
        const parsed = Number(trimmed);
        if (trimmed === '' || trimmed === '-' || !Number.isFinite(parsed)) {
          setDraft(String(value));
          return;
        }
        const clamped = clampVal(parsed);
        setDraft(String(clamped));
        onCommit(clamped);
      }}
      className={className}
    />
  );
}

function ResetSectionButton({
  testId,
  label,
  onClick,
}: {
  testId: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="h-8 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
    >
      <RotateCcw className="w-3 h-3" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function useBaseLifeConfigEditor(onFlash?: (msg: string) => void) {
  const { lang, t } = useI18n();
  const rawBaseLife = useGameStore((s) => s.adminConfig.baseLife);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const cfg = sanitizeBaseLifeConfig(rawBaseLife);

  const commitConfig = (next: BaseLifeConfig, flashMsg?: string) => {
    adminUpdateConfig({
      baseLife: sanitizeBaseLifeConfig(next),
    });
    if (flashMsg) onFlash?.(flashMsg);
  };

  return { lang, t, cfg, commitConfig };
}

export function BaseLifeSwitchesBlock({ onFlash }: BaseLifeBlockProps) {
  const { t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);

  const toggleSwitch = (key: keyof BaseLifeSwitchesConfig, checked: boolean) => {
    commitConfig({
      ...cfg,
      switches: {
        ...cfg.switches,
        [key]: checked,
      },
    });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig(
      {
        ...cfg,
        switches: def.switches,
        updateEveryDays: def.updateEveryDays,
        maxCatchUpDays: def.maxCatchUpDays,
        newsSize: def.newsSize,
      },
      t('admin.baselife.resetBtn')
    );
  };

  return (
    <div data-testid="admin-baselife-switches-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.baselifeSection.switches.desc')}
        </span>
        <ResetSectionButton
          testId="admin-baselife-reset-switches"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 min-w-0">
        {SWITCH_KEYS.map((key) => {
          const checked = Boolean(cfg.switches[key]);
          return (
            <label
              key={key}
              className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2.5 cursor-pointer min-w-0"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 leading-snug">
                  {t(`admin.baselife.switches.${key}`)}
                </div>
                <AdminFieldHint
                  testId={`admin-hint-baselife-switches-${key}`}
                  text={t(`admin.hint.baselife-switches.${key}`)}
                />
                <div className="text-[11px] text-slate-400 leading-snug">
                  {t('admin.baselife.switchHintOff')}
                </div>
              </div>
              <input
                type="checkbox"
                data-testid={`admin-baselife-switch-${key}`}
                checked={checked}
                onChange={(e) => toggleSwitch(key, e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-teal-400 cursor-pointer shrink-0"
              />
            </label>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
          <div className="text-[11px] font-medium text-slate-300">
            {t('admin.baselife.updateEveryDaysLabel')}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([1, 3] as const).map((days) => {
              const active = cfg.updateEveryDays === days;
              return (
                <button
                  key={days}
                  type="button"
                  data-testid={`admin-baselife-update-every-${days}`}
                  aria-pressed={active}
                  onClick={() =>
                    commitConfig({
                      ...cfg,
                      updateEveryDays: days,
                    })
                  }
                  className={`h-8 px-2.5 rounded border text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                      : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  {days === 1
                    ? t('admin.baselife.updateEvery1Day')
                    : t('admin.baselife.updateEvery3Days')}
                </button>
              );
            })}
          </div>
          <div className="text-[10px] text-teal-300 leading-snug">
            {t('admin.baselife.updateEveryEx', { days: cfg.updateEveryDays })}
          </div>
        </div>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.maxCatchUpDaysLabel')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-max-catchup-days"
            value={cfg.maxCatchUpDays}
            min={0}
            onCommit={(val) =>
              commitConfig({ ...cfg, maxCatchUpDays: val })
            }
          />
          <span className="text-[10px] text-teal-300 block leading-snug">
            {t('admin.baselife.maxCatchUpDaysEx', {
              days: cfg.maxCatchUpDays,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.newsSizeLabel')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-news-size"
            value={cfg.newsSize}
            min={0}
            onCommit={(val) => commitConfig({ ...cfg, newsSize: val })}
          />
          <span className="text-[10px] text-teal-300 block leading-snug">
            {t('admin.baselife.newsSizeEx', { count: cfg.newsSize })}
          </span>
        </label>
      </div>
    </div>
  );
}

export function BaseLifeTiersBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);

  const updateTierField = <K extends keyof BaseLifeTierConfig>(
    idx: number,
    key: K,
    val: BaseLifeTierConfig[K]
  ) => {
    const nextTiers = cfg.tiers.map((row, i) =>
      i === idx ? { ...row, [key]: val } : row
    );
    commitConfig({ ...cfg, tiers: nextTiers });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig(
      {
        ...cfg,
        tiers: def.tiers,
        startTierByType: def.startTierByType,
      },
      t('admin.baselife.resetBtn')
    );
  };

  const tier3 = cfg.tiers[2] ?? DEFAULT_BASE_LIFE_CONFIG.tiers[2];
  const popMult = cfg.population.baseRatiosPopulationMultiple ?? 1;

  return (
    <div data-testid="admin-baselife-tiers-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          data-testid="admin-baselife-tiers-example"
          className="px-2.5 py-1.5 rounded border border-sky-500/35 bg-sky-500/10 text-xs text-sky-200 font-medium"
        >
          {t('admin.baselife.tiers.liveExample', {
            name: tier3.nameVi,
            slots: tier3.slots,
            garrisonStart: tier3.garrisonStart,
            garrisonCap: tier3.garrisonCap,
            popCap: formatNum(getTierPopCap(cfg, tier3), lang),
          })}
        </div>
        <ResetSectionButton
          testId="admin-baselife-reset-tiers"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="space-y-0.5 min-w-0">
        <AdminFieldHint
          testId="admin-hint-baselife-tiers-nameVi"
          text={t('admin.hint.baselife-tiers.nameVi')}
        />
        <AdminFieldHint
          testId="admin-hint-baselife-tiers-tierCaps"
          text={t('admin.hint.baselife-tiers.tierCaps')}
        />
        <AdminFieldHint
          testId="admin-hint-baselife-tiers-incomeMultPct"
          text={t('admin.hint.baselife-tiers.incomeMultPct')}
        />
        <AdminFieldHint
          testId="admin-hint-baselife-tiers-siegeHpMultPct"
          text={t('admin.hint.baselife-tiers.siegeHpMultPct')}
        />
      </div>

      <div className="overflow-x-auto max-w-full rounded border border-slate-800 bg-slate-950/60">
        <table className="w-full min-w-[680px] text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/70 text-[11px] text-slate-300">
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colTier')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colNameVi')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colSlots')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colGarrisonStart')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colGarrisonCap')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colPopCap')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colIncomeMultPct')}
              </th>
              <th className="py-2 px-2 font-semibold">
                {t('admin.baselife.tiers.colSiegeHpMultPct')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {cfg.tiers.map((row, idx) => (
              <tr key={idx} data-testid={`admin-baselife-tier-row-${idx}`}>
                <td className="py-1.5 px-2 font-mono-nums font-bold text-sky-300">
                  {idx + 1}
                </td>
                <td className="py-1.5 px-2 min-w-[120px]">
                  <input
                    type="text"
                    data-testid={`admin-baselife-tier-${idx}-nameVi`}
                    value={row.nameVi}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.trim().length > 0) {
                        updateTierField(idx, 'nameVi', val);
                      }
                    }}
                    className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  />
                </td>
                <td className="py-1.5 px-2 w-20">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-slots`}
                    value={row.slots}
                    min={0}
                    onCommit={(val) => updateTierField(idx, 'slots', val)}
                  />
                </td>
                <td className="py-1.5 px-2 w-20">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-garrisonStart`}
                    value={row.garrisonStart}
                    min={0}
                    onCommit={(val) =>
                      updateTierField(idx, 'garrisonStart', val)
                    }
                  />
                </td>
                <td className="py-1.5 px-2 w-20">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-garrisonCap`}
                    value={row.garrisonCap}
                    min={0}
                    onCommit={(val) => updateTierField(idx, 'garrisonCap', val)}
                  />
                </td>
                <td className="py-1.5 px-2 min-w-[140px] align-top">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-popCap`}
                    value={row.popCap}
                    min={0}
                    max={999999999}
                    step={10000}
                    onCommit={(val) => updateTierField(idx, 'popCap', val)}
                  />
                  <div
                    data-testid={`admin-baselife-tier-${idx}-popCap-ex`}
                    className="text-[10px] text-sky-300 leading-snug mt-0.5 break-words"
                  >
                    {t('admin.baselife.tiers.popCapRowEx', {
                      base: formatNum(row.popCap, lang, 0),
                      mult: formatNum(popMult, lang),
                      eff: formatNum(getTierPopCap(cfg, row), lang, 0),
                    })}
                  </div>
                </td>
                <td className="py-1.5 px-2 min-w-[130px] align-top">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-incomeMultPct`}
                    value={row.incomeMultPct}
                    min={0}
                    onCommit={(val) =>
                      updateTierField(idx, 'incomeMultPct', val)
                    }
                  />
                  <div
                    data-testid={`admin-baselife-tier-${idx}-income-ex`}
                    className="text-[10px] text-sky-300 leading-snug mt-0.5 break-words"
                  >
                    {t('admin.baselife.tiers.incomeRowEx', {
                      pct: formatNum(row.incomeMultPct, lang, 0),
                      cr: formatNum(
                        Math.round((1000 * row.incomeMultPct) / 100),
                        lang,
                        0
                      ),
                    })}
                  </div>
                </td>
                <td className="py-1.5 px-2 min-w-[130px] align-top">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-siegeHpMultPct`}
                    value={row.siegeHpMultPct}
                    min={0}
                    onCommit={(val) =>
                      updateTierField(idx, 'siegeHpMultPct', val)
                    }
                  />
                  <div
                    data-testid={`admin-baselife-tier-${idx}-siegeHp-ex`}
                    className="text-[10px] text-sky-300 leading-snug mt-0.5 break-words"
                  >
                    {t('admin.baselife.tiers.siegeHpRowEx', {
                      pct: formatNum(row.siegeHpMultPct, lang, 0),
                      hp: formatNum(
                        Math.round((100 * row.siegeHpMultPct) / 100),
                        lang,
                        0
                      ),
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 min-w-0">
        <div>
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.baselife.tiers.startTierTitle')}
          </div>
          <AdminFieldHint
            testId="admin-hint-baselife-tiers-startTierByType"
            text={t('admin.hint.baselife-tiers.startTierByType')}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 min-w-0">
          {BASE_TYPE_ORDER.map((bt) => (
            <label
              key={bt}
              className="p-2 rounded border border-slate-800 bg-slate-950/60 flex items-center justify-between gap-2 min-w-0"
            >
              <span className="text-xs text-slate-200 truncate">
                {t(`admin.baseSiege.type.${bt}`)}
              </span>
              <select
                data-testid={`admin-baselife-start-tier-${bt}`}
                value={cfg.startTierByType[bt]}
                onChange={(e) =>
                  commitConfig({
                    ...cfg,
                    startTierByType: {
                      ...cfg.startTierByType,
                      [bt]: Number(e.target.value),
                    },
                  })
                }
                className="h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100 shrink-0"
              >
                {[1, 2, 3, 4, 5].map((tierNum) => (
                  <option key={tierNum} value={tierNum}>
                    {t('admin.baselife.tiers.tierOption', {
                      tier: tierNum,
                      name: cfg.tiers[tierNum - 1]?.nameVi ?? String(tierNum),
                    })}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BaseLifePopulationBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const pop = cfg.population;
  const tier1 = cfg.tiers[0] ?? DEFAULT_BASE_LIFE_CONFIG.tiers[0];
  const tier2 = cfg.tiers[1] ?? DEFAULT_BASE_LIFE_CONFIG.tiers[1];
  const tier3 = cfg.tiers[2] ?? DEFAULT_BASE_LIFE_CONFIG.tiers[2];
  const tier5 = cfg.tiers[4] ?? DEFAULT_BASE_LIFE_CONFIG.tiers[4];
  const tier3PopCap = getTierPopCap(cfg, tier3);
  const popMult = pop.baseRatiosPopulationMultiple ?? 1;
  const migrationScalesWithPop = pop.migrationScalesWithPop ?? true;
  const stationName = lang === 'en' ? tier2.nameEn : tier2.nameVi;
  const stationCap = Math.max(1, getTierPopCap(cfg, tier2));
  const stationSamplePop = Math.round(stationCap * 0.4);
  const situationRows: BaseLifePopSituationRow[] =
    pop.situation && pop.situation.length > 0
      ? pop.situation
      : (DEFAULT_BASE_LIFE_CONFIG.population.situation ?? []);
  const findSit = (key: BaseLifePopSituationKey) =>
    situationRows.find((r) => r.key === key) ??
    DEFAULT_BASE_LIFE_CONFIG.population.situation?.find((r) => r.key === key);

  const normalSit = findSit('normal');
  const normalBirthMult = Math.max(0, normalSit?.birthMult ?? 1);
  const normalDeathMult = Math.max(0, normalSit?.deathMult ?? 1);
  const normalBirthsMonth = Math.round(
    stationSamplePop * (pop.birthPctPerMonth / 100) * normalBirthMult
  );
  const normalDeathsMonth = Math.round(
    stationSamplePop * (pop.deathPctPerMonth / 100) * normalDeathMult
  );
  const netPct =
    pop.birthPctPerMonth * normalBirthMult -
    pop.deathPctPerMonth * normalDeathMult;

  const uaSit = findSit('under_attack');
  const uaBirthMult = Math.max(0, uaSit?.birthMult ?? 0.5);
  const uaDeathMult = Math.max(0, uaSit?.deathMult ?? 3);
  const uaBirthsMonth = Math.round(
    stationSamplePop * (pop.birthPctPerMonth / 100) * uaBirthMult
  );
  const uaDeathsMonth = Math.round(
    stationSamplePop * (pop.deathPctPerMonth / 100) * uaDeathMult
  );
  const uaNetPct =
    pop.birthPctPerMonth * uaBirthMult - pop.deathPctPerMonth * uaDeathMult;

  const lowSupplyBelow = pop.lowSupplyBelow ?? 20;
  const lowSupplySit = findSit('low_supply');
  const lowSupplyDeathMult = Math.max(0, lowSupplySit?.deathMult ?? 1.5);
  const lowSupplyDeathsMonth = Math.round(
    stationSamplePop * (pop.deathPctPerMonth / 100) * lowSupplyDeathMult
  );

  const migrationMaxPeopleMonth = Math.round(
    (stationCap - stationSamplePop) * (pop.migrationPctPerMonth / 100)
  );

  const updateSituationRow = (
    key: BaseLifePopSituationKey,
    patch: Partial<BaseLifePopSituationRow>
  ) => {
    const nextSituation = situationRows.map((row) =>
      row.key === key ? { ...row, ...patch } : row
    );
    commitConfig({
      ...cfg,
      population: {
        ...pop,
        situation: nextSituation,
      },
    });
  };

  const safeMigStep = computePopulationStep({
    pop: stationSamplePop,
    popCarry: 0,
    maxPop: stationCap,
    basePopCap: stationCap,
    ownerScore: 0,
    supply: 50,
    days: 1,
    cfg,
  });
  const dangerMigStep = computePopulationStep({
    pop: stationSamplePop,
    popCarry: 0,
    maxPop: stationCap,
    basePopCap: stationCap,
    ownerScore: 100,
    supply: 0,
    days: 1,
    cfg,
  });
  const safeNetPeople = Math.round(
    safeMigStep.naturalDelta + safeMigStep.migrationDelta
  );
  const dangerNetPeople = Math.round(
    dangerMigStep.naturalDelta + dangerMigStep.migrationDelta
  );

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig(
      {
        ...cfg,
        population: def.population,
      },
      t('admin.baselife.resetBtn')
    );
  };

  return (
    <div data-testid="admin-baselife-population-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          data-testid="admin-baselife-population-example"
          className="px-2.5 py-1.5 rounded border border-lime-500/35 bg-lime-500/10 text-xs text-lime-200 font-medium"
        >
          {t('admin.baselife.population.liveExample', {
            stationName,
            pop: formatNum(stationSamplePop, lang, 0),
            births: formatNum(normalBirthsMonth, lang, 0),
            deaths: formatNum(normalDeathsMonth, lang, 0),
            sign: netPct > 0 ? '+' : netPct < 0 ? '−' : '',
            netPct: formatNum(Math.abs(netPct), lang),
          })}
        </div>
        <ResetSectionButton
          testId="admin-baselife-reset-population"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.birthPctPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-birthPctPerMonth"
            value={pop.birthPctPerMonth}
            min={0}
            max={100}
            step={0.5}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, birthPctPerMonth: val },
              })
            }
          />
          <AdminFieldHint
            testId="admin-baselife-hint-pop-birthPctPerMonth"
            text={t('admin.baselife.population.hint.birthPctPerMonth')}
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.birthEx', {
              stationName,
              pop: formatNum(stationSamplePop, lang, 0),
              births: formatNum(normalBirthsMonth, lang, 0),
              pct: formatNum(pop.birthPctPerMonth, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.deathPctPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-deathPctPerMonth"
            value={pop.deathPctPerMonth}
            min={0}
            max={100}
            step={0.5}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, deathPctPerMonth: val },
              })
            }
          />
          <AdminFieldHint
            testId="admin-baselife-hint-pop-deathPctPerMonth"
            text={t('admin.baselife.population.hint.deathPctPerMonth')}
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.deathEx', {
              stationName,
              pop: formatNum(stationSamplePop, lang, 0),
              deaths: formatNum(normalDeathsMonth, lang, 0),
              pct: formatNum(pop.deathPctPerMonth, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.migrationPctPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-migrationPctPerMonth"
            value={pop.migrationPctPerMonth}
            min={0}
            max={100}
            step={0.5}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, migrationPctPerMonth: val },
              })
            }
          />
          <AdminFieldHint
            testId="admin-baselife-hint-pop-migrationPctPerMonth"
            text={t('admin.baselife.population.hint.migrationPctPerMonth')}
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.migrationEx', {
              stationName,
              pop: formatNum(stationSamplePop, lang, 0),
              cap: formatNum(stationCap, lang, 0),
              people: formatNum(Math.max(0, migrationMaxPeopleMonth), lang, 0),
              pct: formatNum(pop.migrationPctPerMonth, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.lowSupplyBelow')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-lowSupplyBelow"
            value={lowSupplyBelow}
            min={0}
            max={100}
            step={1}
            integer={true}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, lowSupplyBelow: val },
              })
            }
          />
          <AdminFieldHint
            testId="admin-baselife-hint-pop-lowSupplyBelow"
            text={t('admin.baselife.population.hint.lowSupplyBelow')}
          />
          <span
            data-testid="admin-baselife-pop-lowSupplyBelow-ex"
            className="text-[10px] text-lime-300 block leading-snug"
          >
            {t('admin.baselife.population.lowSupplyBelowEx', {
              threshold: lowSupplyBelow,
              mult: formatNum(lowSupplyDeathMult, lang),
              deaths: formatNum(lowSupplyDeathsMonth, lang, 0),
            })}
          </span>
        </label>


        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.raidLossPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-raidLossPct"
            value={pop.raidLossPct}
            min={0}
            max={100}
            step={0.5}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, raidLossPct: val },
              })
            }
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.raidLossEx', {
              pop: formatNum(tier3PopCap, lang),
              lost: formatNum(
                Math.round((tier3PopCap * pop.raidLossPct) / 100),
                lang
              ),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.crewPerGear')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-crewPerGear"
            value={pop.crewPerGear}
            min={0}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, crewPerGear: val },
              })
            }
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.crewEx', {
              crew: formatNum(pop.crewPerGear * 6, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.startPopPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-startPopPct"
            value={pop.startPopPct}
            min={0}
            max={100}
            step={1}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, startPopPct: val },
              })
            }
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.startPopEx', {
              popCap: formatNum(tier3PopCap, lang),
              startPop: formatNum(
                Math.round((tier3PopCap * pop.startPopPct) / 100),
                lang
              ),
            })}
          </span>
        </label>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.baseRatiosPopulationMultiple')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-multiple"
            value={popMult}
            min={0.01}
            max={999999999}
            step={0.5}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: {
                  ...pop,
                  baseRatiosPopulationMultiple:
                    val > 0 ? Math.min(999999999, val) : 1,
                },
              })
            }
          />
          <AdminFieldHint
            testId="admin-hint-baselife-pop-multiple"
            text={t('admin.hint.baselife-population.multiple')}
          />
          <span
            data-testid="admin-baselife-pop-multiple-ex"
            className="text-[10px] text-lime-300 block leading-snug break-words"
          >
            {t('admin.baselife.population.multipleEx', {
              mult: formatNum(popMult, lang),
              outpostName: lang === 'en' ? tier1.nameEn : tier1.nameVi,
              outpostBase: formatNum(tier1.popCap, lang, 0),
              outpostCap: formatNum(getTierPopCap(cfg, tier1), lang, 0),
              capitalName: lang === 'en' ? tier5.nameEn : tier5.nameVi,
              capitalBase: formatNum(tier5.popCap, lang, 0),
              capitalCap: formatNum(getTierPopCap(cfg, tier5), lang, 0),
            })}
          </span>
        </div>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0 sm:col-span-2">
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-[11px] font-medium text-slate-200">
              {t('admin.baselife.population.migrationScalesWithPop')}
            </span>
            <input
              type="checkbox"
              data-testid="admin-baselife-pop-migrationScalesWithPop"
              checked={migrationScalesWithPop}
              onChange={(e) =>
                commitConfig({
                  ...cfg,
                  population: {
                    ...pop,
                    migrationScalesWithPop: e.target.checked,
                  },
                })
              }
              className="w-4 h-4 accent-lime-400 cursor-pointer shrink-0"
            />
          </label>
          <AdminFieldHint
            testId="admin-hint-baselife-pop-migrationScalesWithPop"
            text={t('admin.hint.baselife-population.migrationScalesWithPop')}
          />
          <span
            data-testid="admin-baselife-pop-migration-live-ex"
            className="text-[10px] text-lime-300 block leading-snug break-words"
          >
            {t('admin.baselife.population.migrationLiveEx', {
              stationName,
              pop: formatNum(stationSamplePop, lang, 0),
              cap: formatNum(stationCap, lang, 0),
              safeSign: safeNetPeople >= 0 ? '+' : '−',
              safeDelta: formatNum(Math.abs(safeNetPeople), lang, 0),
              dangerSign: dangerNetPeople >= 0 ? '+' : '−',
              dangerDelta: formatNum(Math.abs(dangerNetPeople), lang, 0),
            })}
          </span>
        </div>
      </div>

      {/* Situation multiplier table */}
      <div className="space-y-1.5 min-w-0 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.baselife.population.situationHeading')}
            </div>
            <AdminFieldHint
              testId="admin-baselife-hint-pop-situation"
              text={t('admin.baselife.population.hint.situation')}
            />
          </div>
          <div
            data-testid="admin-baselife-pop-situation-example"
            className="px-2.5 py-1 rounded border border-lime-500/30 bg-lime-500/10 text-[11px] text-lime-200 font-medium"
          >
            {t('admin.baselife.population.situationUnderAttackEx', {
              stationName,
              pop: formatNum(stationSamplePop, lang, 0),
              births: formatNum(uaBirthsMonth, lang, 0),
              deaths: formatNum(uaDeathsMonth, lang, 0),
              sign: uaNetPct > 0 ? '+' : uaNetPct < 0 ? '−' : '',
              netPct: formatNum(Math.abs(uaNetPct), lang),
            })}
          </div>
        </div>
        <div className="overflow-x-auto max-w-full rounded border border-slate-800 bg-slate-950/60">
          <table className="w-full min-w-[560px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/70 text-[11px] text-slate-300">
                <th className="py-2 px-2.5 font-semibold">
                  {t('admin.baselife.population.colSituation')}
                </th>
                <th className="py-2 px-2.5 font-semibold">
                  {t('admin.baselife.population.colBirthMult')}
                </th>
                <th className="py-2 px-2.5 font-semibold">
                  {t('admin.baselife.population.colDeathMult')}
                </th>
                <th className="py-2 px-2.5 font-semibold">
                  {t('admin.baselife.population.colSituationEx')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {situationRows.map((row) => {
                const rowBirths = Math.round(
                  stationSamplePop *
                    (pop.birthPctPerMonth / 100) *
                    Math.max(0, row.birthMult)
                );
                const rowDeaths = Math.round(
                  stationSamplePop *
                    (pop.deathPctPerMonth / 100) *
                    Math.max(0, row.deathMult)
                );
                return (
                  <tr
                    key={row.key}
                    data-testid={`admin-baselife-pop-situation-row-${row.key}`}
                  >
                    <td className="py-1.5 px-2.5 text-slate-200 font-medium whitespace-nowrap">
                      {lang === 'en' ? (row.labelEn ?? row.labelVi) : row.labelVi}
                    </td>
                    <td className="py-1.5 px-2.5">
                      <LiveNumberInput
                        testId={`admin-baselife-pop-situation-${row.key}-birthMult`}
                        value={row.birthMult}
                        min={0}
                        max={999999999}
                        step={0.1}
                        integer={false}
                        onCommit={(val) =>
                          updateSituationRow(row.key, { birthMult: val })
                        }
                        className="w-20 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                      />
                    </td>
                    <td className="py-1.5 px-2.5">
                      <LiveNumberInput
                        testId={`admin-baselife-pop-situation-${row.key}-deathMult`}
                        value={row.deathMult}
                        min={0}
                        max={999999999}
                        step={0.1}
                        integer={false}
                        onCommit={(val) =>
                          updateSituationRow(row.key, { deathMult: val })
                        }
                        className="w-20 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                      />
                    </td>
                    <td className="py-1.5 px-2.5 text-[11px] text-lime-300 font-mono-nums whitespace-nowrap">
                      {row.key === 'low_supply'
                        ? t('admin.baselife.population.situationRowLowSupplyEx', {
                            deathMult: formatNum(row.deathMult, lang),
                            deaths: formatNum(rowDeaths, lang, 0),
                          })
                        : t('admin.baselife.population.situationRowEx', {
                            births: formatNum(rowBirths, lang, 0),
                            deaths: formatNum(rowDeaths, lang, 0),
                          })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function BaseLifeSecurityBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const sec = cfg.security;

  const updateBandField = <K extends keyof BaseLifeSecurityBand>(
    bandKey: BaseLifeSecurityBand['key'],
    field: K,
    val: BaseLifeSecurityBand[K]
  ) => {
    const nextBands = sec.bands.map((b) =>
      b.key === bandKey ? { ...b, [field]: val } : b
    );
    commitConfig({
      ...cfg,
      security: {
        ...sec,
        bands: nextBands,
      },
    });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig(
      {
        ...cfg,
        security: def.security,
      },
      t('admin.baselife.resetBtn')
    );
  };

  const v2Enabled = sec.v2Enabled !== false;
  const v2: BaseLifeSecurityV2Config = {
    ...DEFAULT_BASE_LIFE_SECURITY_V2,
    ...(sec.v2 ?? {}),
  };

  const updateV2Field = <K extends keyof BaseLifeSecurityV2Config>(
    field: K,
    val: BaseLifeSecurityV2Config[K]
  ) => {
    commitConfig({
      ...cfg,
      security: {
        ...sec,
        v2: {
          ...v2,
          [field]: val,
        },
      },
    });
  };

  const v2ExBase = v2.baseline1Hop;
  const v2ExGear = 6 * v2.perStationedGear;
  const v2ExPatrol = 10 * v2.perPatrolSortie;
  const v2ExWins = 2 * v2.perWin;
  const v2ExEnemy = 1 * v2.perAdjacentEnemy;
  const v2ExNet = v2ExBase + v2ExGear + v2ExPatrol + v2ExWins - v2ExEnemy;

  const hostilePts = 2 * sec.perHostileNeighbour;
  const garrisonDelta = -(4 * sec.calmPerGarrisonGear);
  const supplyDelta =
    80 >= sec.supplyGoodAt
      ? -sec.supplyGoodCalm
      : 80 < sec.supplyBadBelow
        ? sec.supplyBadStress
        : 0;
  const totalDelta = hostilePts + garrisonDelta + supplyDelta;

  return (
    <div data-testid="admin-baselife-security-block" className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          data-testid="admin-baselife-security-example"
          className="px-2.5 py-1.5 rounded border border-orange-500/35 bg-orange-500/10 text-xs text-orange-200 font-medium"
        >
          {v2Enabled
            ? t('admin.baselife.security.v2.liveExample', {
                base: formatNum(v2ExBase, lang, 0),
                gear: formatNum(v2ExGear, lang, 0),
                patrol: formatNum(v2ExPatrol, lang, 0),
                wins: formatNum(v2ExWins, lang, 0),
                enemy: formatNum(v2ExEnemy, lang, 0),
                net: formatNum(v2ExNet, lang, 0),
                carryPct: formatNum(v2.carryPct, lang, 0),
              })
            : t('admin.baselife.security.liveExample', {
                hostilePart: formatSigned(hostilePts, lang),
                garrisonPart: formatSigned(garrisonDelta, lang),
                supplyPart: formatSigned(supplyDelta, lang),
                totalPart: formatSigned(totalDelta, lang),
              })}
        </div>
        <ResetSectionButton
          testId="admin-baselife-reset-security"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      {/* Security v2 toggle & monthly parameters */}
      <div
        data-testid="admin-baselife-sec-v2-section"
        className="space-y-3 rounded border border-slate-800 bg-slate-950/50 p-3 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.baselife.security.v2.heading')}
            </div>
            <div className="text-[11px] text-slate-400">
              {t('admin.baselife.security.v2.desc')}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={v2Enabled}
            data-testid="admin-baselife-sec-v2Enabled"
            onClick={() =>
              commitConfig({
                ...cfg,
                security: {
                  ...sec,
                  v2Enabled: !v2Enabled,
                  v2,
                },
              })
            }
            className={`px-3 h-8 rounded text-xs font-semibold border transition-colors shrink-0 ${
              v2Enabled
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
          >
            {v2Enabled
              ? t('admin.baselife.security.v2.switchOn')
              : t('admin.baselife.security.v2.switchOff')}
          </button>
        </div>

        <div
          data-testid="admin-baselife-sec-v2-fields"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0"
        >
          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.baseline1Hop')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-baseline1Hop"
              value={v2.baseline1Hop}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('baseline1Hop', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.baseline1HopEx', {
                pts: formatNum(v2.baseline1Hop, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.baseline2Hop')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-baseline2Hop"
              value={v2.baseline2Hop}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('baseline2Hop', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.baseline2HopEx', {
                pts: formatNum(v2.baseline2Hop, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.baseline3PlusHop')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-baseline3PlusHop"
              value={v2.baseline3PlusHop}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('baseline3PlusHop', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.baseline3PlusHopEx', {
                pts: formatNum(v2.baseline3PlusHop, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perStationedGear')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perStationedGear"
              value={v2.perStationedGear}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perStationedGear', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perStationedGearEx', {
                pts: formatNum(6 * v2.perStationedGear, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perPatrolSortie')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perPatrolSortie"
              value={v2.perPatrolSortie}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perPatrolSortie', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perPatrolSortieEx', {
                pts: formatNum(10 * v2.perPatrolSortie, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perPirateSortie')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perPirateSortie"
              value={v2.perPirateSortie}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perPirateSortie', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perPirateSortieEx', {
                pts: formatNum(4 * v2.perPirateSortie, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perWin')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perWin"
              value={v2.perWin}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perWin', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perWinEx', {
                pts: formatNum(2 * v2.perWin, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perRaided')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perRaided"
              value={v2.perRaided}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perRaided', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perRaidedEx', {
                pts: formatNum(v2.perRaided, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perLost')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perLost"
              value={v2.perLost}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perLost', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perLostEx', {
                pts: formatNum(v2.perLost, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perAdjacentEnemy')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perAdjacentEnemy"
              value={v2.perAdjacentEnemy}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perAdjacentEnemy', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perAdjacentEnemyEx', {
                pts: formatNum(2 * v2.perAdjacentEnemy, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.perPirateUnanswered')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-perPirateUnanswered"
              value={v2.perPirateUnanswered}
              min={0}
              max={999999999}
              onCommit={(val) => updateV2Field('perPirateUnanswered', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.perPirateUnansweredEx', {
                pts: formatNum(v2.perPirateUnanswered, lang, 0),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.v2.carryPct')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-v2-carryPct"
              value={v2.carryPct}
              min={0}
              max={100}
              onCommit={(val) => updateV2Field('carryPct', val)}
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.v2.carryPctEx', {
                pts: formatNum(Math.round((60000 * v2.carryPct) / 100), lang, 0),
              })}
            </span>
          </label>
        </div>
      </div>

      {/* 5-row band table */}
      <div className="space-y-1.5 min-w-0">
        <div>
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.baselife.security.bandsHeading')}
          </div>
          <div className="space-y-0.5 min-w-0">
            <AdminFieldHint
              testId="admin-hint-baselife-security-bandLabelVi"
              text={t('admin.hint.baselife-security.bandLabelVi')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-security-bandMin"
              text={t('admin.hint.baselife-security.bandMin')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-security-bandColorHex"
              text={t('admin.hint.baselife-security.bandColorHex')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-security-bandAllyShips"
              text={t('admin.hint.baselife-security.bandAllyShips')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-security-bandEnemyShipPct"
              text={t('admin.hint.baselife-security.bandEnemyShipPct')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-security-bandEnemyGear"
              text={t('admin.hint.baselife-security.bandEnemyGear')}
            />
          </div>
        </div>
        <div className="overflow-x-auto max-w-full rounded border border-slate-800 bg-slate-950/60">
          <table className="w-full min-w-[660px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/70 text-[11px] text-slate-300">
                <th className="py-2 px-2 font-semibold">
                  {t('admin.baselife.security.colBand')}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {t('admin.baselife.security.colLabelVi')}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {t('admin.baselife.security.colMin')}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {t('admin.baselife.security.colColorHex')}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {t('admin.baselife.security.colAllyShips')}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {t('admin.baselife.security.colEnemyShipPct')}
                </th>
                <th className="py-2 px-2 font-semibold">
                  {t('admin.baselife.security.colEnemyGear')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sec.bands.map((band, idx) => (
                <tr
                  key={band.key}
                  data-testid={`admin-baselife-band-row-${idx}`}
                  data-band-key={band.key}
                >
                  <td className="py-1.5 px-2 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-mono-nums text-[11px] text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: band.colorHex }}
                      />
                      <span>{idx + 1}</span>
                    </span>
                  </td>
                  <td className="py-1.5 px-2 min-w-[130px]">
                    <input
                      type="text"
                      data-testid={`admin-baselife-band-${band.key}-labelVi`}
                      value={band.labelVi}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.trim().length > 0) {
                          updateBandField(band.key, 'labelVi', val);
                        }
                      }}
                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    />
                  </td>
                  <td className="py-1.5 px-2 min-w-[110px] align-top">
                    <LiveNumberInput
                      testId={`admin-baselife-band-${band.key}-min`}
                      ariaLabel={`band-${idx}-min`}
                      value={band.min}
                      min={0}
                      max={100}
                      onCommit={(val) => updateBandField(band.key, 'min', val)}
                    />
                    <div
                      data-testid={`admin-baselife-band-${band.key}-min-ex`}
                      className="text-[10px] text-orange-300 leading-snug mt-0.5 break-words"
                    >
                      {t('admin.baselife.security.bandMinEx', {
                        min: formatNum(band.min, lang, 0),
                      })}
                    </div>
                  </td>
                  <td className="py-1.5 px-2 w-28 align-top">
                    <input
                      type="text"
                      data-testid={`admin-baselife-band-${band.key}-colorHex`}
                      value={band.colorHex}
                      onChange={(e) => {
                        const val = e.target.value.trim();
                        if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                          updateBandField(band.key, 'colorHex', val);
                        }
                      }}
                      className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                  </td>
                  <td className="py-1.5 px-2 min-w-[130px] align-top">
                    <LiveNumberInput
                      testId={`admin-baselife-band-${band.key}-allyShips`}
                      value={Math.max(0, band.allyShips)}
                      min={0}
                      max={999999999}
                      onCommit={(val) =>
                        updateBandField(band.key, 'allyShips', Math.max(0, val))
                      }
                    />
                    <div
                      data-testid={`admin-baselife-band-${band.key}-allyShips-ex`}
                      className="text-[10px] text-orange-300 leading-snug mt-0.5 break-words"
                    >
                      {t('admin.baselife.security.bandAllyShipsEx', {
                        ships: formatNum(4 + Math.max(0, band.allyShips), lang, 0),
                      })}
                    </div>
                    <div
                      data-testid={`admin-baselife-band-${band.key}-allyShips-note`}
                      className="text-[10px] text-slate-400 leading-snug mt-0.5 break-words"
                    >
                      {t('admin.baselife.security.bandAllyShipsNote')}
                    </div>
                  </td>
                  <td className="py-1.5 px-2 min-w-[125px] align-top">
                    <LiveNumberInput
                      testId={`admin-baselife-band-${band.key}-enemyShipPct`}
                      value={band.enemyShipPct}
                      min={-100}
                      max={100}
                      onCommit={(val) =>
                        updateBandField(band.key, 'enemyShipPct', val)
                      }
                    />
                    <div
                      data-testid={`admin-baselife-band-${band.key}-enemyShipPct-ex`}
                      className="text-[10px] text-orange-300 leading-snug mt-0.5 break-words"
                    >
                      {t('admin.baselife.security.bandEnemyShipPctEx', {
                        pct: formatNum(100 + band.enemyShipPct, lang, 0),
                        ships: formatNum(
                          Math.max(
                            0,
                            Math.round((6 * (100 + band.enemyShipPct)) / 100)
                          ),
                          lang,
                          0
                        ),
                      })}
                    </div>
                  </td>
                  <td className="py-1.5 px-2 min-w-[140px] align-top">
                    <div
                      data-testid={`admin-baselife-band-${band.key}-enemyGear-note`}
                      className="text-[11px] text-slate-300 leading-snug"
                    >
                      <span className="font-mono-nums font-semibold text-amber-300 mr-1">
                        {idx === sec.bands.length - 1 ? '+1' : '+0'}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5 break-words">
                        {t('admin.baselife.security.bandEnemyGearReadOnly')}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drift fields */}
      <div className="space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.baselife.security.driftHeading')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.enemyCapitalLabelVi')}
            </span>
            <input
              type="text"
              data-testid="admin-baselife-sec-enemyCapitalLabelVi"
              value={sec.enemyCapitalLabelVi}
              onChange={(e) => {
                if (e.target.value.trim().length > 0) {
                  commitConfig({
                    ...cfg,
                    security: { ...sec, enemyCapitalLabelVi: e.target.value },
                  });
                }
              }}
              className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.enemyCapitalLabelEx', {
                label: sec.enemyCapitalLabelVi,
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.ourCapitalScore')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-ourCapitalScore"
              value={sec.ourCapitalScore}
              min={0}
              max={100}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, ourCapitalScore: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.ourCapitalScoreEx', {
                score: sec.ourCapitalScore,
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.perHostileNeighbour')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-perHostileNeighbour"
              value={sec.perHostileNeighbour}
              min={0}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, perHostileNeighbour: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.perHostileNeighbourEx', {
                pts: formatNum(2 * sec.perHostileNeighbour, lang),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.strongNeighbourMult')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-strongNeighbourMult"
              value={sec.strongNeighbourMult}
              min={0}
              step={0.5}
              integer={false}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, strongNeighbourMult: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.strongNeighbourMultEx', {
                pts: formatNum(
                  sec.perHostileNeighbour * sec.strongNeighbourMult,
                  lang
                ),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.calmPerGarrisonGear')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-calmPerGarrisonGear"
              value={sec.calmPerGarrisonGear}
              min={0}
              step={0.1}
              integer={false}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, calmPerGarrisonGear: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.calmPerGarrisonGearEx', {
                pts: formatNum(4 * sec.calmPerGarrisonGear, lang),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.supplyGoodAt')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-supplyGoodAt"
              value={sec.supplyGoodAt}
              min={0}
              max={100}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, supplyGoodAt: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.supplyGoodAtEx', {
                pct: sec.supplyGoodAt,
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.supplyGoodCalm')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-supplyGoodCalm"
              value={sec.supplyGoodCalm}
              min={0}
              step={0.5}
              integer={false}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, supplyGoodCalm: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.supplyGoodCalmEx', {
                at: sec.supplyGoodAt,
                pts: formatNum(sec.supplyGoodCalm, lang),
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.supplyBadBelow')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-supplyBadBelow"
              value={sec.supplyBadBelow}
              min={0}
              max={100}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, supplyBadBelow: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.supplyBadBelowEx', {
                pct: sec.supplyBadBelow,
              })}
            </span>
          </label>

          <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.baselife.security.supplyBadStress')}
            </span>
            <LiveNumberInput
              testId="admin-baselife-sec-supplyBadStress"
              value={sec.supplyBadStress}
              min={0}
              step={0.5}
              integer={false}
              onCommit={(val) =>
                commitConfig({
                  ...cfg,
                  security: { ...sec, supplyBadStress: val },
                })
              }
            />
            <span className="text-[10px] text-orange-300 block leading-snug">
              {t('admin.baselife.security.supplyBadStressEx', {
                below: sec.supplyBadBelow,
                pts: formatNum(sec.supplyBadStress, lang),
              })}
            </span>
          </label>
        </div>
      </div>

      {/* 7 jumps */}
      <div className="space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.baselife.security.jumpsHeading')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
          {JUMP_KEYS.map((jKey) => {
            const val = sec.jumps[jKey];
            return (
              <label
                key={jKey}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0"
              >
                <span className="text-[11px] font-medium text-slate-300 block">
                  {t(`admin.baselife.security.jump.${jKey}`)}
                </span>
                <LiveNumberInput
                  testId={`admin-baselife-jump-${jKey}`}
                  value={val}
                  min={-100}
                  max={100}
                  onCommit={(nextVal) =>
                    commitConfig({
                      ...cfg,
                      security: {
                        ...sec,
                        jumps: {
                          ...sec.jumps,
                          [jKey]: nextVal,
                        },
                      },
                    })
                  }
                />
                <span className="text-[10px] text-orange-300 block leading-snug">
                  {t('admin.baselife.security.jumpEx', {
                    signed: formatSigned(val, lang),
                  })}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function BaseLifeClashesBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const cl = cfg.clashes;

  const bandLabel = (key: string): string => {
    const found = cfg.security.bands.find((b) => b.key === key);
    if (!found) return key;
    return lang === 'en' ? found.labelEn : found.labelVi;
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig(
      {
        ...cfg,
        clashes: def.clashes,
      },
      t('admin.baselife.resetBtn')
    );
  };

  const rawCap = Math.floor((cl.skirmishesPerUpdate * cl.raidRatioPct) / 100);
  const effectiveCap =
    cl.raidMax > 0
      ? Math.min(cl.raidMax, Math.max(cl.raidMin, rawCap))
      : rawCap;

  return (
    <div data-testid="admin-baselife-clashes-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          data-testid="admin-baselife-clashes-example"
          className="px-2.5 py-1.5 rounded border border-orange-500/35 bg-orange-500/10 text-xs text-orange-200 font-medium"
        >
          {t('admin.baselife.clashes.liveExample', {
            pairs: cl.skirmishesPerUpdate,
            ratio: cl.raidRatioPct,
            cap: effectiveCap,
            days: cl.musterDays,
          })}
        </div>
        <ResetSectionButton
          testId="admin-baselife-reset-clashes"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.minBandKey')}
          </span>
          <select
            data-testid="admin-baselife-clash-minBandKey"
            value={cl.minBandKey}
            onChange={(e) =>
              commitConfig({
                ...cfg,
                clashes: {
                  ...cl,
                  minBandKey: e.target
                    .value as BaseLifeConfig['clashes']['minBandKey'],
                },
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            {cfg.security.bands.map((b) => (
              <option key={b.key} value={b.key}>
                {lang === 'en' ? b.labelEn : b.labelVi} ({b.min}+)
              </option>
            ))}
          </select>
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.minBandEx', {
              band: bandLabel(cl.minBandKey),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.clashChanceAtMaxPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-clashChanceAtMaxPct"
            value={cl.clashChanceAtMaxPct}
            min={0}
            max={100}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                clashes: { ...cl, clashChanceAtMaxPct: val },
              })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.clashChanceEx', {
              pct: cl.clashChanceAtMaxPct,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.raidBandKey')}
          </span>
          <select
            data-testid="admin-baselife-clash-raidBandKey"
            value={cl.raidBandKey}
            onChange={(e) =>
              commitConfig({
                ...cfg,
                clashes: {
                  ...cl,
                  raidBandKey: e.target
                    .value as BaseLifeConfig['clashes']['raidBandKey'],
                },
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            {cfg.security.bands.map((b) => (
              <option key={b.key} value={b.key}>
                {lang === 'en' ? b.labelEn : b.labelVi} ({b.min}+)
              </option>
            ))}
          </select>
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.raidBandEx', {
              band: bandLabel(cl.raidBandKey),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.raidRatioPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-raidRatioPct"
            value={cl.raidRatioPct}
            min={0}
            max={100}
            onCommit={(val) =>
              commitConfig({ ...cfg, clashes: { ...cl, raidRatioPct: val } })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.raidRatioEx', { pct: cl.raidRatioPct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.raidMin')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-raidMin"
            value={cl.raidMin}
            min={0}
            onCommit={(val) =>
              commitConfig({ ...cfg, clashes: { ...cl, raidMin: val } })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.raidMinEx', { n: cl.raidMin })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.raidMax')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-raidMax"
            value={cl.raidMax}
            min={cl.raidMin}
            onCommit={(val) =>
              commitConfig({ ...cfg, clashes: { ...cl, raidMax: val } })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.raidMaxEx', { n: cl.raidMax })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.musterDays')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-musterDays"
            value={cl.musterDays}
            min={0}
            onCommit={(val) =>
              commitConfig({ ...cfg, clashes: { ...cl, musterDays: val } })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.musterDaysEx', {
              days: cl.musterDays,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.skirmishesPerUpdate')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-skirmishesPerUpdate"
            value={cl.skirmishesPerUpdate}
            min={0}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                clashes: { ...cl, skirmishesPerUpdate: val },
              })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.skirmishesEx', {
              n: cl.skirmishesPerUpdate,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.skirmishSiegeShieldDmg')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-skirmishSiegeShieldDmg"
            value={cl.skirmishSiegeShieldDmg}
            min={0}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                clashes: { ...cl, skirmishSiegeShieldDmg: val },
              })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.shieldDmgEx', {
              dmg: formatNum(cl.skirmishSiegeShieldDmg, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.clashes.skirmishSiegeHpDmg')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-clash-skirmishSiegeHpDmg"
            value={cl.skirmishSiegeHpDmg}
            min={0}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                clashes: { ...cl, skirmishSiegeHpDmg: val },
              })
            }
          />
          <span className="text-[10px] text-orange-300 block leading-snug">
            {t('admin.baselife.clashes.hpDmgEx', {
              dmg: formatNum(cl.skirmishSiegeHpDmg, lang),
            })}
          </span>
        </label>
      </div>
    </div>
  );
}

function OptionalNumberInput({
  testId,
  value,
  min,
  max,
  step = 1,
  integer = true,
  placeholder = '',
  onCommit,
  className = 'w-16 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-[11px] font-mono-nums text-slate-100',
  ariaLabel,
}: {
  testId: string;
  value: number | undefined;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  placeholder?: string;
  onCommit: (nextVal: number | undefined) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [draft, setDraft] = useState(value !== undefined ? String(value) : '');

  useEffect(() => {
    setDraft(value !== undefined ? String(value) : '');
  }, [value]);

  const clampVal = (n: number): number => {
    let v = integer ? Math.round(n) : n;
    if (min !== undefined && v < min) v = min;
    if (max !== undefined && v > max) v = max;
    return v;
  };

  return (
    <input
      type="number"
      data-testid={testId}
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      placeholder={placeholder}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const trimmed = raw.trim();
        if (trimmed === '') {
          onCommit(undefined);
          return;
        }
        if (trimmed === '-') return;
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) return;
        onCommit(clampVal(parsed));
      }}
      onBlur={() => {
        const trimmed = draft.trim();
        if (trimmed === '') {
          setDraft('');
          onCommit(undefined);
          return;
        }
        const parsed = Number(trimmed);
        if (trimmed === '-' || !Number.isFinite(parsed)) {
          setDraft(value !== undefined ? String(value) : '');
          return;
        }
        const clamped = clampVal(parsed);
        setDraft(String(clamped));
        onCommit(clamped);
      }}
      className={className}
    />
  );
}

export function BaseLifeGarrisonBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const g = cfg.garrison;

  const updateGarrison = (patch: Partial<BaseLifeConfig['garrison']>) => {
    commitConfig({ ...cfg, garrison: { ...g, ...patch } });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig({ ...cfg, garrison: def.garrison }, t('admin.baselife.resetBtn'));
  };

  return (
    <div data-testid="admin-baselife-garrison-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-baselife-garrison-live-example"
          className="text-[11px] font-medium text-cyan-300"
        >
          {t('admin.baselife.garrison.liveExample', {
            cost: formatNum(g.upkeepPerGearMonth, lang),
            total: formatNum(8 * g.upkeepPerGearMonth, lang),
          })}
        </span>
        <ResetSectionButton
          testId="admin-baselife-reset-garrison"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.upkeepPerGearMonth')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-upkeepPerGearMonth"
            value={g.upkeepPerGearMonth}
            min={0}
            onCommit={(val) => updateGarrison({ upkeepPerGearMonth: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.upkeepEx', {
              cost: formatNum(g.upkeepPerGearMonth, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.recruitCost')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-recruitCost"
            value={g.recruitCost}
            min={0}
            onCommit={(val) => updateGarrison({ recruitCost: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.recruitEx', {
              cost: formatNum(g.recruitCost, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 block cursor-pointer min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-300">
              {t('admin.baselife.garrison.autoRefill')}
            </span>
            <input
              type="checkbox"
              data-testid="admin-baselife-garrison-autoRefill"
              checked={g.autoRefill}
              onChange={(e) => updateGarrison({ autoRefill: e.target.checked })}
              className="w-4 h-4 accent-cyan-400 cursor-pointer shrink-0"
            />
          </div>
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {g.autoRefill
              ? t('admin.baselife.garrison.autoRefillOn')
              : t('admin.baselife.garrison.autoRefillOff')}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.refillEveryDays')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-refillEveryDays"
            value={g.refillEveryDays}
            min={0}
            onCommit={(val) => updateGarrison({ refillEveryDays: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.refillDaysEx', {
              days: g.refillEveryDays,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.repairFee')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-repairFee"
            value={g.repairFee}
            min={0}
            onCommit={(val) => updateGarrison({ repairFee: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.repairFeeEx', {
              cost: formatNum(g.repairFee, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.repairDays')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-repairDays"
            value={g.repairDays}
            min={0}
            onCommit={(val) => updateGarrison({ repairDays: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.repairDaysEx', {
              days: g.repairDays,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.joinDefendMax')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-joinDefendMax"
            value={g.joinDefendMax}
            min={0}
            onCommit={(val) => updateGarrison({ joinDefendMax: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.joinDefendEx', {
              n: g.joinDefendMax,
            })}
          </span>
          <span
            data-testid="admin-baselife-garrison-joinDefendMax-hint"
            className="text-[10px] text-amber-300/90 block leading-snug"
          >
            {t('admin.baselife.garrison.joinDefendHint')}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.supportPerBarracksLevel')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-supportPerBarracksLevel"
            value={g.supportPerBarracksLevel}
            min={0}
            onCommit={(val) => updateGarrison({ supportPerBarracksLevel: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.supportSlotsEx', {
              n: g.supportPerBarracksLevel,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.supportHireCost')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-supportHireCost"
            value={g.supportHireCost}
            min={0}
            onCommit={(val) => updateGarrison({ supportHireCost: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.supportHireEx', {
              cost: formatNum(g.supportHireCost, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.garrison.supportUpkeepMonth')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-garrison-supportUpkeepMonth"
            value={g.supportUpkeepMonth}
            min={0}
            onCommit={(val) => updateGarrison({ supportUpkeepMonth: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.garrison.supportUpkeepEx', {
              cost: formatNum(g.supportUpkeepMonth, lang),
            })}
          </span>
        </label>
      </div>
    </div>
  );
}

export function BaseLifeChiVienBlock({ onFlash }: BaseLifeBlockProps) {
  const { t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const cv = cfg.chiVien;

  const updateChiVien = (patch: Partial<BaseLifeConfig['chiVien']>) => {
    commitConfig({ ...cfg, chiVien: { ...cv, ...patch } });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig({ ...cfg, chiVien: def.chiVien }, t('admin.baselife.resetBtn'));
  };

  const exampleTotal = Math.max(0, Math.min(100, cv.baseChancePct + cv.relayBonusPct));

  return (
    <div data-testid="admin-baselife-chivien-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-baselife-chivien-live-example"
          className="text-[11px] font-medium text-cyan-300"
        >
          {t('admin.baselife.chivien.liveExample', {
            base: cv.baseChancePct,
            relay: cv.relayBonusPct,
            total: exampleTotal,
          })}
        </span>
        <ResetSectionButton
          testId="admin-baselife-reset-chivien"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.sendPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-sendPct"
            value={cv.sendPct}
            min={0}
            max={100}
            onCommit={(val) => updateChiVien({ sendPct: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.sendEx', { pct: cv.sendPct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.keepPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-keepPct"
            value={cv.keepPct}
            min={0}
            max={100}
            onCommit={(val) => updateChiVien({ keepPct: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.keepEx', { pct: cv.keepPct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.baseChancePct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-baseChancePct"
            value={cv.baseChancePct}
            min={0}
            max={100}
            onCommit={(val) => updateChiVien({ baseChancePct: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.baseChanceEx', { pct: cv.baseChancePct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.perExtraHopPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-perExtraHopPct"
            value={cv.perExtraHopPct}
            min={0}
            max={100}
            onCommit={(val) => updateChiVien({ perExtraHopPct: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.perExtraHopEx', { pct: cv.perExtraHopPct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.perDangerBandPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-perDangerBandPct"
            value={cv.perDangerBandPct}
            min={0}
            max={100}
            onCommit={(val) => updateChiVien({ perDangerBandPct: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.perDangerBandEx', { pct: cv.perDangerBandPct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.relayBonusPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-relayBonusPct"
            value={cv.relayBonusPct}
            min={0}
            max={100}
            onCommit={(val) => updateChiVien({ relayBonusPct: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.relayBonusEx', { pct: cv.relayBonusPct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.capitalHops')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-capitalHops"
            value={cv.capitalHops}
            min={0}
            onCommit={(val) => updateChiVien({ capitalHops: val })}
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.capitalHopsEx', { hops: cv.capitalHops })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.keepMinPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-keepMinPct"
            value={cv.keepMinPct}
            min={0}
            max={100}
            onCommit={(val) =>
              updateChiVien({
                keepMinPct: val,
                keepMaxPct: Math.max(val, cv.keepMaxPct),
              })
            }
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.keepMinEx', {
              min: cv.keepMinPct,
              max: cv.keepMaxPct,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.keepMaxPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-keepMaxPct"
            value={cv.keepMaxPct}
            min={0}
            max={100}
            onCommit={(val) =>
              updateChiVien({
                keepMaxPct: Math.max(cv.keepMinPct, val),
              })
            }
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.keepMaxEx', {
              max: cv.keepMaxPct,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.lateChancePct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-lateChancePct"
            value={cv.lateChancePct}
            min={0}
            max={100}
            onCommit={(val) => updateChiVien({ lateChancePct: val })}
          />
          <span
            data-testid="admin-baselife-chivien-late-live-example"
            className="text-[10px] text-cyan-300 block leading-snug"
          >
            {t('admin.baselife.chivien.lateEx', {
              pct: cv.lateChancePct,
              min: cv.lateMinRound,
              max: cv.lateMaxRound,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.lateMinRound')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-lateMinRound"
            value={cv.lateMinRound}
            min={2}
            onCommit={(val) =>
              updateChiVien({
                lateMinRound: val,
                lateMaxRound: Math.max(val, cv.lateMaxRound),
              })
            }
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.lateMinRoundEx', { round: cv.lateMinRound })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.chivien.lateMaxRound')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-chivien-lateMaxRound"
            value={cv.lateMaxRound}
            min={2}
            onCommit={(val) =>
              updateChiVien({
                lateMaxRound: Math.max(cv.lateMinRound, val),
              })
            }
          />
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.lateMaxRoundEx', { round: cv.lateMaxRound })}
          </span>
        </label>
      </div>

      <label className="flex items-center justify-between gap-3 p-2.5 rounded border border-slate-800 bg-slate-950/60 cursor-pointer min-w-0">
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.baselife.chivien.enemyChiVien')}
          </span>
          <span className="text-[10px] text-cyan-300 block leading-snug">
            {t('admin.baselife.chivien.enemyChiVienEx')}
          </span>
        </div>
        <input
          type="checkbox"
          data-testid="admin-baselife-chivien-enemyChiVien"
          checked={cv.enemyChiVien}
          onChange={(e) => updateChiVien({ enemyChiVien: e.target.checked })}
          className="h-4 w-4 accent-cyan-400 shrink-0"
        />
      </label>
    </div>
  );
}

export function BaseLifeSupplyBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const sp = cfg.supply;

  const updateSupply = (patch: Partial<BaseLifeConfig['supply']>) => {
    commitConfig({ ...cfg, supply: { ...sp, ...patch } });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig({ ...cfg, supply: def.supply }, t('admin.baselife.resetBtn'));
  };

  const after10Days = computeSupplyStep({
    supply: sp.start,
    underAttack: false,
    days: 10,
    cfg,
    supplyDecayPct: 0,
  });
  const passiveLevel = sp.passiveLevel ?? 40;
  const passiveRefillPerDay = sp.passiveRefillPerDay ?? 2;
  const passiveRefillExText =
    passiveLevel <= 20
      ? t('admin.baselife.supply.passiveRefillNoFrom20Ex', {
          level: passiveLevel,
        })
      : passiveRefillPerDay <= 0
      ? t('admin.baselife.supply.passiveRefillZeroEx', {
          level: passiveLevel,
        })
      : t('admin.baselife.supply.passiveRefillEx', {
          level: passiveLevel,
          days: Math.ceil((passiveLevel - 20) / passiveRefillPerDay),
        });

  return (
    <div data-testid="admin-baselife-supply-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-baselife-supply-live-example"
          className="text-[11px] font-medium text-amber-300"
        >
          {t('admin.baselife.supply.liveExample', {
            start: sp.start,
            decay: sp.decayPerDay,
            left: after10Days,
          })}
        </span>
        <ResetSectionButton
          testId="admin-baselife-reset-supply"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.supply.start')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-supply-start"
            value={sp.start}
            min={0}
            max={100}
            onCommit={(val) => updateSupply({ start: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.supply.startEx', { pct: sp.start })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.supply.decayPerDay')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-supply-decayPerDay"
            value={sp.decayPerDay}
            min={0}
            onCommit={(val) => updateSupply({ decayPerDay: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.supply.decayPerDayEx', { pct: sp.decayPerDay })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.supply.decayUnderAttackPerDay')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-supply-decayUnderAttackPerDay"
            value={sp.decayUnderAttackPerDay}
            min={0}
            onCommit={(val) => updateSupply({ decayUnderAttackPerDay: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.supply.decayAttackEx', {
              pct: sp.decayUnderAttackPerDay,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.supply.buyCostPer10')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-supply-buyCostPer10"
            value={sp.buyCostPer10}
            min={0}
            onCommit={(val) => updateSupply({ buyCostPer10: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.supply.buyCostEx', {
              cost: formatNum(sp.buyCostPer10, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.supply.deliveredAmount')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-supply-deliveredAmount"
            value={sp.deliveredAmount}
            min={0}
            onCommit={(val) => updateSupply({ deliveredAmount: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.supply.deliveredEx', {
              amount: sp.deliveredAmount,
            })}
          </span>
        </label>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.supply.passiveLevel')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-supply-passiveLevel"
            value={passiveLevel}
            min={0}
            max={100}
            onCommit={(val) => updateSupply({ passiveLevel: val })}
          />
          <AdminFieldHint
            testId="admin-hint-baselife-supply-passiveLevel"
            text={t('admin.hint.baselife-supply.passiveLevel')}
          />
          <span
            data-testid="admin-baselife-supply-passiveLevel-ex"
            className="text-[10px] text-amber-300 block leading-snug break-words"
          >
            {t('admin.baselife.supply.passiveLevelEx', {
              level: passiveLevel,
            })}
          </span>
        </div>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.supply.passiveRefillPerDay')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-supply-passiveRefillPerDay"
            value={passiveRefillPerDay}
            min={0}
            max={999999999}
            step={0.5}
            integer={false}
            onCommit={(val) => updateSupply({ passiveRefillPerDay: val })}
          />
          <AdminFieldHint
            testId="admin-hint-baselife-supply-passiveRefillPerDay"
            text={t('admin.hint.baselife-supply.passiveRefillPerDay')}
          />
          <span
            data-testid="admin-baselife-supply-passiveRefillPerDay-ex"
            className="text-[10px] text-amber-300 block leading-snug break-words"
          >
            {passiveRefillExText}
          </span>
        </div>
      </div>
    </div>
  );
}

export function BaseLifeEconomyBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const ec = cfg.economy;

  const [baseDraft, setBaseDraft] = useState(ec.splitBasePct);
  const [nationDraft, setNationDraft] = useState(ec.splitNationPct);
  const [cmdDraft, setCmdDraft] = useState(ec.splitCommanderPct);
  const [subsidyDraft, setSubsidyDraft] = useState(ec.subsidyCapPerMonth);

  useEffect(() => {
    setBaseDraft(ec.splitBasePct);
    setNationDraft(ec.splitNationPct);
    setCmdDraft(ec.splitCommanderPct);
    setSubsidyDraft(ec.subsidyCapPerMonth);
  }, [
    ec.splitBasePct,
    ec.splitNationPct,
    ec.splitCommanderPct,
    ec.subsidyCapPerMonth,
  ]);

  const splitSum = baseDraft + nationDraft + cmdDraft;
  const isValidSum = splitSum === 100;

  const handleSave = () => {
    if (!isValidSum) return;
    commitConfig(
      {
        ...cfg,
        economy: {
          splitBasePct: baseDraft,
          splitNationPct: nationDraft,
          splitCommanderPct: cmdDraft,
          subsidyCapPerMonth: subsidyDraft,
        },
      },
      t('admin.baselife.economy.savedFlash')
    );
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    setBaseDraft(def.economy.splitBasePct);
    setNationDraft(def.economy.splitNationPct);
    setCmdDraft(def.economy.splitCommanderPct);
    setSubsidyDraft(def.economy.subsidyCapPerMonth);
    commitConfig({ ...cfg, economy: def.economy }, t('admin.baselife.resetBtn'));
  };

  return (
    <div data-testid="admin-baselife-economy-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-baselife-economy-live-example"
          className="text-[11px] font-medium text-amber-300"
        >
          {t('admin.baselife.economy.liveExample', {
            base: formatNum(Math.round((1000 * baseDraft) / 100), lang),
            nation: formatNum(Math.round((1000 * nationDraft) / 100), lang),
            cmd: formatNum(Math.round((1000 * cmdDraft) / 100), lang),
          })}
        </span>
        <ResetSectionButton
          testId="admin-baselife-reset-economy"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.economy.splitBasePct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-economy-splitBasePct"
            value={baseDraft}
            min={0}
            max={100}
            onCommit={setBaseDraft}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.economy.splitFieldEx', { pct: baseDraft })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.economy.splitNationPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-economy-splitNationPct"
            value={nationDraft}
            min={0}
            max={100}
            onCommit={setNationDraft}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.economy.splitFieldEx', { pct: nationDraft })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.economy.splitCommanderPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-economy-splitCommanderPct"
            value={cmdDraft}
            min={0}
            max={100}
            onCommit={setCmdDraft}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.economy.splitFieldEx', { pct: cmdDraft })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.economy.subsidyCapPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-economy-subsidyCapPerMonth"
            value={subsidyDraft}
            min={0}
            onCommit={setSubsidyDraft}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.baselife.economy.subsidyCapEx', {
              cap: formatNum(subsidyDraft, lang),
            })}
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {!isValidSum ? (
          <span
            data-testid="admin-baselife-economy-sum-error"
            className="text-xs font-medium text-red-400"
          >
            {t('admin.baselife.economy.sumError', { sum: splitSum })}
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">
            {splitSum}% / 100%
          </span>
        )}
        <button
          type="button"
          data-testid="admin-baselife-economy-save"
          disabled={!isValidSum}
          onClick={handleSave}
          className={`min-h-[36px] px-3 rounded border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
            isValidSum
              ? 'border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 cursor-pointer'
              : 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed opacity-60'
          }`}
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.baselife.economy.saveBtn')}</span>
        </button>
      </div>
    </div>
  );
}

export function BaseLifeBuildingsBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const b = cfg.buildings;

  const updateBuildings = (patch: Partial<BaseLifeConfig['buildings']>) => {
    commitConfig({ ...cfg, buildings: { ...b, ...patch } });
  };

  const updateCatalogRow = (
    idx: number,
    patch: Partial<BaseLifeBuildingDef>
  ) => {
    const nextCatalog = b.catalog.map((row, i) =>
      i === idx ? { ...row, ...patch } : row
    );
    updateBuildings({ catalog: nextCatalog });
  };

  const updateCostAtLevel = (rowIdx: number, lvlIdx: number, nextCost: number) => {
    const row = b.catalog[rowIdx];
    if (!row) return;
    const nextCosts = [...row.costByLevel];
    nextCosts[lvlIdx] = nextCost;
    updateCatalogRow(rowIdx, { costByLevel: nextCosts });
  };

  const togglePrebuilt = (tierKey: string, buildingId: string) => {
    const current = b.prebuiltByTier[tierKey] ?? [];
    const exists = current.includes(buildingId);
    const nextList = exists
      ? current.filter((id) => id !== buildingId)
      : [...current, buildingId];
    updateBuildings({
      prebuiltByTier: {
        ...b.prebuiltByTier,
        [tierKey]: nextList,
      },
    });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig({ ...cfg, buildings: def.buildings }, t('admin.baselife.resetBtn'));
  };

  const keepPct = Math.max(0, 100 - b.discountPct);
  const discountedDays = Math.round((b.baseBuildDays * keepPct) / 100);
  const buildLiveText =
    b.discountFirstN > 0 && b.discountPct > 0
      ? t('admin.baselife.buildings.liveExampleDiscounted', {
          firstN: b.discountFirstN,
          discounted: discountedDays,
          keepPct,
          base: b.baseBuildDays,
          nextN: b.discountFirstN + 1,
        })
      : t('admin.baselife.buildings.liveExampleFlat', {
          base: b.baseBuildDays,
        });

  return (
    <div data-testid="admin-baselife-buildings-block" className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-baselife-buildings-live-example"
          className="text-[11px] font-medium text-violet-300"
        >
          {buildLiveText}
        </span>
        <ResetSectionButton
          testId="admin-baselife-reset-buildings"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.buildings.baseBuildDays')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-buildings-baseBuildDays"
            value={b.baseBuildDays}
            min={0}
            onCommit={(val) => updateBuildings({ baseBuildDays: val })}
          />
          <span className="text-[10px] text-violet-300 block leading-snug">
            {t('admin.baselife.buildings.baseBuildDaysEx', { days: b.baseBuildDays })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.buildings.discountFirstN')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-buildings-discountFirstN"
            value={b.discountFirstN}
            min={0}
            onCommit={(val) => updateBuildings({ discountFirstN: val })}
          />
          <span className="text-[10px] text-violet-300 block leading-snug">
            {t('admin.baselife.buildings.discountFirstNEx', { n: b.discountFirstN })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.buildings.discountPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-buildings-discountPct"
            value={b.discountPct}
            min={0}
            max={100}
            onCommit={(val) => updateBuildings({ discountPct: val })}
          />
          <span className="text-[10px] text-violet-300 block leading-snug">
            {t('admin.baselife.buildings.discountPctEx', { pct: b.discountPct })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.buildings.staffPerLevel')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-buildings-staffPerLevel"
            value={b.staffPerLevel}
            min={0}
            onCommit={(val) => updateBuildings({ staffPerLevel: val })}
          />
          <span className="text-[10px] text-violet-300 block leading-snug">
            {t('admin.baselife.buildings.staffPerLevelEx', { staff: b.staffPerLevel })}
          </span>
        </label>
      </div>

      {(() => {
        const ab = sanitizeAutoBuildConfig(cfg.autoBuild);
        const pol = sanitizeAutoBuildPolicyConfig(ab.policy);
        const aidCfg = sanitizeAutoBuildAidConfig(ab.aid);
        const crews = sanitizeBuildingsCrewsConfig(b.crews);
        const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
        const updateAb = (patch: Partial<typeof ab>) => {
          commitConfig({ ...cfg, autoBuild: { ...ab, ...patch } });
        };
        const updatePol = (patch: Partial<typeof pol>) => {
          updateAb({ policy: { ...pol, ...patch, holdDaysMigrated: true } });
        };
        const updateAid = (patch: Partial<typeof aidCfg>) => {
          updateAb({ aid: { ...aidCfg, ...patch } });
        };
        const updateCrews = (patch: Partial<typeof crews>) => {
          updateBuildings({ crews: { ...crews, ...patch } });
        };
        const movePriority = (
          key: 'priorityFrontline' | 'priorityInterior',
          idx: number,
          dir: -1 | 1
        ) => {
          const list = [...ab[key]];
          const nextIdx = idx + dir;
          if (nextIdx < 0 || nextIdx >= list.length) return;
          const tmp = list[idx];
          list[idx] = list[nextIdx];
          list[nextIdx] = tmp;
          updateAb({ [key]: list });
        };
        const buildingName = (id: string) => {
          const def = b.catalog.find((d) => d.id === id);
          return def ? (lang === 'en' ? def.nameEn : def.nameVi) : id;
        };
        const fortBase = crews.byType.fortress ?? crews.defaultCrews;
        const fortPerMk = crews.crewsPerMk.fortress ?? crews.crewsPerMk.default;
        const reserveTotal = Math.round(
          ab.reserveUpkeepMonths * 2000 + ab.reserveDeficitMonths * 1700
        );
        const emReserveTotal = Math.round(pol.emergencyReserveMonths * 2000);
        return (
          <AdminSection
            id="baselife-autobuild"
            title={t('admin.baselife.autoBuild.sectionTitle')}
            description={t('admin.baselife.autoBuild.sectionDesc')}
            defaultOpen={false}
          >
            <div className="space-y-4 min-w-0">
              {/* Switches */}
              <div className="flex flex-wrap gap-3 min-w-0">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    data-testid="admin-baselife-autobuild-enabled"
                    checked={ab.enabled}
                    onChange={(e) => updateAb({ enabled: e.target.checked })}
                  />
                  <span>{t('admin.baselife.autoBuild.enabled')}</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    data-testid="admin-baselife-autobuild-policyEnabled"
                    checked={pol.enabled}
                    onChange={(e) => updatePol({ enabled: e.target.checked })}
                  />
                  <span>{t('admin.baselife.autoBuild.policyEnabled')}</span>
                </label>
              </div>

              {/* Core numbers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.everyDays')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-everyDays"
                    value={ab.everyDays}
                    min={1}
                    max={999999999}
                    onCommit={(val) => updateAb({ everyDays: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.everyDaysEx', { days: ab.everyDays })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.reserveUpkeepMonths')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-reserveUpkeepMonths"
                    value={ab.reserveUpkeepMonths}
                    min={0}
                    max={999999999}
                    integer={false}
                    onCommit={(val) => updateAb({ reserveUpkeepMonths: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.reserveEx', {
                      upkeep: ab.reserveUpkeepMonths,
                      deficit: ab.reserveDeficitMonths,
                      total: reserveTotal.toLocaleString(locale),
                    })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.reserveDeficitMonths')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-reserveDeficitMonths"
                    value={ab.reserveDeficitMonths}
                    min={0}
                    max={999999999}
                    integer={false}
                    onCommit={(val) => updateAb({ reserveDeficitMonths: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.reserveEx', {
                      upkeep: ab.reserveUpkeepMonths,
                      deficit: ab.reserveDeficitMonths,
                      total: reserveTotal.toLocaleString(locale),
                    })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.supplyBelow')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-supplyBelow"
                    value={ab.supplyBelow}
                    min={0}
                    max={100}
                    onCommit={(val) => updateAb({ supplyBelow: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.supplyBelowEx', { pct: ab.supplyBelow })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.cancelPauseDays')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-cancelPauseDays"
                    value={ab.cancelPauseDays}
                    min={0}
                    max={999999999}
                    onCommit={(val) => updateAb({ cancelPauseDays: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.cancelPauseDaysEx', {
                      days: ab.cancelPauseDays,
                    })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.holdDays')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-holdDays"
                    value={pol.overrideMinDays}
                    min={0}
                    max={999999999}
                    onCommit={(val) => updatePol({ overrideMinDays: val })}
                  />
                  <span
                    data-testid="admin-baselife-autobuild-holdDays-ex"
                    className="text-[10px] text-violet-300 block leading-snug"
                  >
                    {t('admin.baselife.autoBuild.holdDaysEx', {
                      until: 10 + Math.max(0, Math.floor(pol.overrideMinDays)),
                    })}
                  </span>
                </label>
              </div>

              {/* Emergency policy fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 min-w-0">
                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.emergencySupply')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-emergencySupply"
                    value={pol.emergencySupply}
                    min={0}
                    max={100}
                    onCommit={(val) => updatePol({ emergencySupply: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.emergencySupplyEx', {
                      pct: pol.emergencySupply,
                    })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.emergencySiegeHpPct')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-emergencySiegeHpPct"
                    value={pol.emergencySiegeHpPct}
                    min={0}
                    max={100}
                    onCommit={(val) => updatePol({ emergencySiegeHpPct: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.emergencySiegeHpPctEx', {
                      pct: pol.emergencySiegeHpPct,
                    })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.emergencyReserveMonths')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-emergencyReserveMonths"
                    value={pol.emergencyReserveMonths}
                    min={0}
                    max={999999999}
                    integer={false}
                    onCommit={(val) => updatePol({ emergencyReserveMonths: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.emergencyReserveMonthsEx', {
                      total: emReserveTotal.toLocaleString(locale),
                    })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.emergencyCooldownDays')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-emergencyCooldownDays"
                    value={pol.emergencyCooldownDays}
                    min={0}
                    max={999999999}
                    onCommit={(val) => updatePol({ emergencyCooldownDays: val })}
                  />
                  <span className="text-[10px] text-violet-300 block leading-snug">
                    {t('admin.baselife.autoBuild.emergencyCooldownDaysEx', {
                      days: pol.emergencyCooldownDays,
                    })}
                  </span>
                </label>
              </div>

              {/* Nation council aid budgets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.aidBudgetPct')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-aidBudgetPct"
                    value={aidCfg.budgetPctPerMonth}
                    min={0}
                    max={100}
                    integer={false}
                    onCommit={(val) => updateAid({ budgetPctPerMonth: val })}
                  />
                  <span
                    data-testid="admin-baselife-autobuild-aidBudgetPct-ex"
                    className="text-[10px] text-violet-300 block leading-snug"
                  >
                    {t('admin.baselife.autoBuild.aidBudgetPctEx', {
                      pct: aidCfg.budgetPctPerMonth,
                      amount: Math.floor(
                        (1400000 * aidCfg.budgetPctPerMonth) / 100
                      ).toLocaleString(locale),
                    })}
                  </span>
                </label>

                <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.baselife.autoBuild.aidEmergencyBudgetPct')}
                  </span>
                  <LiveNumberInput
                    testId="admin-baselife-autobuild-aidEmergencyBudgetPct"
                    value={aidCfg.emergencyBudgetPctPerMonth}
                    min={0}
                    max={100}
                    integer={false}
                    onCommit={(val) =>
                      updateAid({ emergencyBudgetPctPerMonth: val })
                    }
                  />
                  <span
                    data-testid="admin-baselife-autobuild-aidEmergencyBudgetPct-ex"
                    className="text-[10px] text-violet-300 block leading-snug"
                  >
                    {t('admin.baselife.autoBuild.aidEmergencyBudgetPctEx', {
                      pct: aidCfg.emergencyBudgetPctPerMonth,
                      amount: Math.floor(
                        (1400000 * aidCfg.emergencyBudgetPctPerMonth) / 100
                      ).toLocaleString(locale),
                    })}
                  </span>
                </label>
              </div>

              {/* Build crews */}
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                  <span className="text-[11px] font-semibold text-slate-200">
                    {t('admin.baselife.autoBuild.crewsTableTitle')}
                  </span>
                  <span
                    data-testid="admin-baselife-autobuild-crews-ex"
                    className="text-[10px] text-violet-300"
                  >
                    {t('admin.baselife.autoBuild.crewsEx', {
                      base: fortBase,
                      perMk: fortPerMk,
                      total: fortBase + fortPerMk,
                    })}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 min-w-0">
                  <label className="p-2 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                    <span className="text-[11px] text-slate-300 block">
                      {t('admin.baselife.autoBuild.defaultCrews')}
                    </span>
                    <LiveNumberInput
                      testId="admin-baselife-autobuild-defaultCrews"
                      value={crews.defaultCrews}
                      min={0}
                      max={999999999}
                      onCommit={(val) => updateCrews({ defaultCrews: val })}
                    />
                  </label>
                  <label className="p-2 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
                    <span className="text-[11px] text-slate-300 block">
                      {t('admin.baselife.autoBuild.crewsPerMkDefault')}
                    </span>
                    <LiveNumberInput
                      testId="admin-baselife-autobuild-crewsPerMk-default"
                      value={crews.crewsPerMk.default}
                      min={0}
                      max={999999999}
                      integer={false}
                      onCommit={(val) =>
                        updateCrews({
                          crewsPerMk: { ...crews.crewsPerMk, default: val },
                        })
                      }
                    />
                  </label>
                  {ALL_BASE_TYPES.map((bt) => (
                    <label
                      key={`crews-${bt}`}
                      className="p-2 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0"
                    >
                      <span className="text-[11px] text-slate-300 block truncate">
                        {bt}
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 min-w-0">
                        <LiveNumberInput
                          testId={`admin-baselife-autobuild-crews-${bt}`}
                          value={crews.byType[bt] ?? crews.defaultCrews}
                          min={0}
                          max={999999999}
                          ariaLabel={`${bt} base crews`}
                          onCommit={(val) =>
                            updateCrews({
                              byType: { ...crews.byType, [bt]: val },
                            })
                          }
                        />
                        <LiveNumberInput
                          testId={`admin-baselife-autobuild-crewsPerMk-${bt}`}
                          value={crews.crewsPerMk[bt] ?? crews.crewsPerMk.default}
                          min={0}
                          max={999999999}
                          integer={false}
                          ariaLabel={`${bt} crews per MK`}
                          onCommit={(val) =>
                            updateCrews({
                              crewsPerMk: { ...crews.crewsPerMk, [bt]: val },
                            })
                          }
                        />
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Priority lists */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
                {(['priorityFrontline', 'priorityInterior'] as const).map(
                  (listKey) => (
                    <div
                      key={listKey}
                      data-testid={`admin-baselife-autobuild-${listKey}`}
                      className="rounded border border-slate-800 bg-slate-950/60 p-2.5 space-y-1.5 min-w-0"
                    >
                      <div className="text-[11px] font-semibold text-slate-200">
                        {t(
                          listKey === 'priorityFrontline'
                            ? 'admin.baselife.autoBuild.priorityFrontline'
                            : 'admin.baselife.autoBuild.priorityInterior'
                        )}
                      </div>
                      <ol className="space-y-1 min-w-0">
                        {ab[listKey].map((id, idx) => (
                          <li
                            key={`${listKey}-${id}`}
                            className="flex items-center justify-between gap-2 text-xs text-slate-200 min-w-0"
                          >
                            <span className="truncate min-w-0">
                              {idx + 1}. {buildingName(id)}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                data-testid={`admin-baselife-${listKey}-up-${id}`}
                                disabled={idx === 0}
                                onClick={() => movePriority(listKey, idx, -1)}
                                className="min-h-[32px] px-2 rounded border border-slate-700 bg-slate-900 text-[11px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                {t('admin.baselife.autoBuild.moveUp')}
                              </button>
                              <button
                                type="button"
                                data-testid={`admin-baselife-${listKey}-down-${id}`}
                                disabled={idx === ab[listKey].length - 1}
                                onClick={() => movePriority(listKey, idx, 1)}
                                className="min-h-[32px] px-2 rounded border border-slate-700 bg-slate-900 text-[11px] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                              >
                                {t('admin.baselife.autoBuild.moveDown')}
                              </button>
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )
                )}
              </div>
            </div>
          </AdminSection>
        );
      })()}

      <div className="space-y-2 min-w-0">
        <div>
          <div className="text-[11px] font-semibold text-slate-200">
            {t('admin.baselife.buildings.catalogHeading')}
          </div>
          <div className="space-y-0.5 min-w-0">
            <AdminFieldHint
              testId="admin-hint-baselife-buildings-catalogName"
              text={t('admin.hint.baselife-buildings.catalogName')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-buildings-maxLevel"
              text={t('admin.hint.baselife-buildings.maxLevel')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-buildings-minTier"
              text={t('admin.hint.baselife-buildings.minTier')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-buildings-capitalOnly"
              text={t('admin.hint.baselife-buildings.capitalOnly')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-buildings-costByLevel"
              text={t('admin.hint.baselife-buildings.costByLevel')}
            />
            <AdminFieldHint
              testId="admin-hint-baselife-buildings-staffPerLevel"
              text={t('admin.hint.baselife-buildings.staffPerLevel')}
            />
          </div>
        </div>
        <div className="overflow-x-auto rounded border border-slate-800 max-w-full">
          <table className="w-full min-w-[780px] text-left border-collapse text-xs">
            <thead className="bg-slate-900/90 text-[11px] text-slate-300">
              <tr>
                <th className="px-2 py-2 border-b border-slate-800">
                  {t('admin.baselife.buildings.colName')}
                </th>
                <th className="px-2 py-2 border-b border-slate-800">
                  {t('admin.baselife.buildings.colMaxLevel')}
                </th>
                <th className="px-2 py-2 border-b border-slate-800">
                  {t('admin.baselife.buildings.colMinTier')}
                </th>
                <th className="px-2 py-2 border-b border-slate-800">
                  {t('admin.baselife.buildings.colCapitalOnly')}
                </th>
                <th className="px-2 py-2 border-b border-slate-800">
                  {t('admin.baselife.buildings.colCostByLevel')}
                </th>
                <th className="px-2 py-2 border-b border-slate-800">
                  {t('admin.baselife.buildings.colStaff')}
                </th>
              </tr>
            </thead>
            <tbody>
              {b.catalog.map((row, rowIdx) => (
                <tr
                  key={row.id}
                  data-testid={`admin-baselife-building-row-${row.id}`}
                  className="border-b border-slate-800/70 odd:bg-slate-950/40"
                >
                  <td className="px-2 py-2 space-y-1 align-top">
                    <input
                      type="text"
                      data-testid={`admin-baselife-building-nameVi-${row.id}`}
                      aria-label={`${row.id} VI`}
                      value={row.nameVi}
                      onChange={(e) =>
                        updateCatalogRow(rowIdx, { nameVi: e.target.value })
                      }
                      className="w-40 h-7 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100 block"
                    />
                    <input
                      type="text"
                      data-testid={`admin-baselife-building-nameEn-${row.id}`}
                      aria-label={`${row.id} EN`}
                      value={row.nameEn}
                      onChange={(e) =>
                        updateCatalogRow(rowIdx, { nameEn: e.target.value })
                      }
                      className="w-40 h-7 px-2 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-300 block"
                    />
                  </td>
                  <td className="px-2 py-2 align-top">
                    <LiveNumberInput
                      testId={`admin-baselife-building-maxLevel-${row.id}`}
                      value={row.maxLevel}
                      min={1}
                      max={10}
                      onCommit={(val) => updateCatalogRow(rowIdx, { maxLevel: val })}
                      className="w-16 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                  </td>
                  <td className="px-2 py-2 align-top min-w-[110px]">
                    <LiveNumberInput
                      testId={`admin-baselife-building-minTier-${row.id}`}
                      value={row.minTier}
                      min={1}
                      max={5}
                      onCommit={(val) => updateCatalogRow(rowIdx, { minTier: val })}
                      className="w-16 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                    />
                    <div
                      data-testid={`admin-baselife-building-minTier-ex-${row.id}`}
                      className="text-[10px] text-violet-300 leading-snug mt-0.5 break-words"
                    >
                      {t('admin.baselife.buildings.minTierRowEx', {
                        tier: row.minTier,
                      })}
                    </div>
                  </td>
                  <td className="px-2 py-2 align-top">
                    <input
                      type="checkbox"
                      data-testid={`admin-baselife-building-capitalOnly-${row.id}`}
                      aria-label={`${row.id} capital only`}
                      checked={row.capitalOnly}
                      onChange={(e) =>
                        updateCatalogRow(rowIdx, { capitalOnly: e.target.checked })
                      }
                      className="w-4 h-4 accent-violet-400 cursor-pointer mt-1.5"
                    />
                  </td>
                  <td className="px-2 py-2 align-top">
                    <div className="flex flex-wrap gap-1.5 min-w-[220px]">
                      {row.costByLevel.map((cost, lvlIdx) => (
                        <label
                          key={lvlIdx}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-400"
                        >
                          <span>L{lvlIdx + 1}</span>
                          <LiveNumberInput
                            testId={`admin-baselife-building-cost-${row.id}-${lvlIdx + 1}`}
                            value={cost}
                            min={0}
                            onCommit={(val) =>
                              updateCostAtLevel(rowIdx, lvlIdx, val)
                            }
                            className="w-20 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-[11px] font-mono-nums text-slate-100"
                          />
                        </label>
                      ))}
                    </div>
                    {row.costByLevel.length > 0 && (() => {
                      const sampleIdx = row.costByLevel.length >= 2 ? 1 : 0;
                      const sampleCost = row.costByLevel[sampleIdx] ?? 0;
                      return (
                        <div
                          data-testid={`admin-baselife-building-cost-ex-${row.id}`}
                          className="text-[10px] text-violet-300 leading-snug mt-1 break-words"
                        >
                          {t('admin.baselife.buildings.costRowEx', {
                            lv: sampleIdx + 1,
                            cr: formatNum(sampleCost, lang, 0),
                          })}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-2 py-2 align-top min-w-[125px]">
                    <OptionalNumberInput
                      testId={`admin-baselife-building-staff-${row.id}`}
                      value={row.staffPerLevel}
                      min={0}
                      placeholder={String(b.staffPerLevel)}
                      onCommit={(val) =>
                        updateCatalogRow(rowIdx, { staffPerLevel: val })
                      }
                      className="w-20 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-[11px] font-mono-nums text-slate-100"
                    />
                    <div
                      data-testid={`admin-baselife-building-staff-ex-${row.id}`}
                      className="text-[10px] text-violet-300 leading-snug mt-0.5 break-words"
                    >
                      {t('admin.baselife.buildings.staffRowEx', {
                        each: formatNum(row.staffPerLevel ?? b.staffPerLevel, lang, 0),
                        total: formatNum(
                          2 * (row.staffPerLevel ?? b.staffPerLevel),
                          lang,
                          0
                        ),
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-2 min-w-0">
        <div>
          <div className="text-[11px] font-semibold text-slate-200">
            {t('admin.baselife.buildings.prebuiltHeading')}
          </div>
          <AdminFieldHint
            testId="admin-hint-baselife-buildings-prebuiltByTier"
            text={t('admin.hint.baselife-buildings.prebuiltByTier')}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 min-w-0">
          {(['1', '2', '3', '4', '5'] as const).map((tierKey, idx) => {
            const tierRow = cfg.tiers[idx];
            const tierName = lang === 'en' ? tierRow?.nameEn : tierRow?.nameVi;
            const selected = b.prebuiltByTier[tierKey] ?? [];
            return (
              <div
                key={tierKey}
                data-testid={`admin-baselife-prebuilt-tier-${tierKey}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-200">
                    {t('admin.baselife.tiers.tierOption', {
                      tier: tierKey,
                      name: tierName ?? tierKey,
                    })}
                  </span>
                  <span className="text-[10px] text-violet-300">
                    {t('admin.baselife.buildings.prebuiltCount', {
                      count: selected.length,
                    })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {b.catalog.map((bld) => {
                    const checked = selected.includes(bld.id);
                    return (
                      <label
                        key={bld.id}
                        className={`px-2 py-1 rounded border text-[11px] inline-flex items-center gap-1.5 cursor-pointer ${
                          checked
                            ? 'border-violet-400/60 bg-violet-500/20 text-violet-100'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          data-testid={`admin-baselife-prebuilt-${tierKey}-${bld.id}`}
                          checked={checked}
                          onChange={() => togglePrebuilt(tierKey, bld.id)}
                          className="w-3.5 h-3.5 accent-violet-400 cursor-pointer"
                        />
                        <span>{lang === 'en' ? bld.nameEn : bld.nameVi}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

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

export function BaseLifeTraitsBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const tr = cfg.traits;
  const totalTraitWeight = tr.table.reduce(
    (sum, r) => sum + Math.max(0, r.weight),
    0
  );

  const updateTraits = (patch: Partial<BaseLifeConfig['traits']>) => {
    commitConfig({ ...cfg, traits: { ...tr, ...patch } });
  };

  const updateTraitRow = (idx: number, patch: Partial<BaseLifeTraitDef>) => {
    const nextTable = tr.table.map((row, i) =>
      i === idx ? { ...row, ...patch } : row
    );
    updateTraits({ table: nextTable });
  };

  const updateTraitEffect = (
    idx: number,
    key: keyof BaseLifeTraitEffects,
    value: number | boolean | undefined
  ) => {
    const row = tr.table[idx];
    if (!row) return;
    const nextEffects: BaseLifeTraitEffects = { ...row.effects };
    if (value === undefined || value === false) {
      delete nextEffects[key];
    } else {
      (nextEffects as Record<string, number | boolean>)[key] = value;
    }
    updateTraitRow(idx, { effects: nextEffects });
  };

  const addTraitRow = () => {
    const existingIds = new Set(tr.table.map((r) => r.id));
    let n = tr.table.length + 1;
    let id = `custom_trait_${n}`;
    while (existingIds.has(id)) {
      n += 1;
      id = `custom_trait_${n}`;
    }
    const newRow: BaseLifeTraitDef = {
      id,
      nameVi: `${t('admin.baselife.traits.newVi')} ${n}`,
      nameEn: `${t('admin.baselife.traits.newEn')} ${n}`,
      positive: true,
      weight: 10,
      effects: { incomePct: 5 },
    };
    updateTraits({ table: [...tr.table, newRow] });
  };

  const removeTraitRow = (idx: number) => {
    if (tr.table.length <= 1) return;
    updateTraits({ table: tr.table.filter((_, i) => i !== idx) });
  };

  const resetSection = () => {
    const def = cloneBaseLifeConfig(DEFAULT_BASE_LIFE_CONFIG);
    commitConfig({ ...cfg, traits: def.traits }, t('admin.baselife.resetBtn'));
  };

  return (
    <div data-testid="admin-baselife-traits-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-baselife-traits-old-note"
          className="text-[11px] text-slate-400"
        >
          {t('admin.baselife.traits.oldMapNote')}
        </span>
        <ResetSectionButton
          testId="admin-baselife-reset-traits"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.traits.maxPerBase')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-traits-maxPerBase"
            value={tr.maxPerBase}
            min={0}
            onCommit={(val) => updateTraits({ maxPerBase: val })}
          />
          <span className="text-[10px] text-violet-300 block leading-snug">
            {t('admin.baselife.traits.maxPerBaseEx', { n: tr.maxPerBase })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.traits.chanceNonePct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-traits-chanceNonePct"
            value={tr.chanceNonePct}
            min={0}
            max={100}
            onCommit={(val) => updateTraits({ chanceNonePct: val })}
          />
          <span className="text-[10px] text-violet-300 block leading-snug">
            {t('admin.baselife.traits.chanceNoneEx', { pct: tr.chanceNonePct })}
          </span>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-300">
          {tr.table.length} {t('admin.baselifeSection.traits.title')}
        </span>
        <button
          type="button"
          data-testid="admin-baselife-trait-add"
          onClick={addTraitRow}
          className="h-8 px-2.5 rounded border border-violet-500/50 bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.baselife.traits.addRowBtn')}</span>
        </button>
      </div>

      <div className="space-y-0.5 min-w-0">
        <AdminFieldHint
          testId="admin-hint-baselife-traits-namePolarity"
          text={t('admin.hint.baselife-traits.namePolarity')}
        />
        <AdminFieldHint
          testId="admin-hint-baselife-traits-weight"
          text={t('admin.hint.baselife-traits.weight')}
        />
        <AdminFieldHint
          testId="admin-hint-baselife-traits-effects"
          text={t('admin.hint.baselife-traits.effects')}
        />
        <AdminFieldHint
          testId="admin-hint-baselife-traits-hiddenFromIntel"
          text={t('admin.hint.baselife-traits.hiddenFromIntel')}
        />
      </div>

      <div className="overflow-x-auto rounded border border-slate-800 max-w-full">
        <table className="w-full min-w-[920px] text-left border-collapse text-xs">
          <thead className="bg-slate-900/90 text-[11px] text-slate-300">
            <tr>
              <th className="px-2 py-2 border-b border-slate-800">
                {t('admin.baselife.traits.colNameVi')}
              </th>
              <th className="px-2 py-2 border-b border-slate-800">
                {t('admin.baselife.traits.colNameEn')}
              </th>
              <th className="px-2 py-2 border-b border-slate-800">
                {t('admin.baselife.traits.colPolarity')}
              </th>
              <th className="px-2 py-2 border-b border-slate-800">
                {t('admin.baselife.traits.colWeight')}
              </th>
              <th className="px-2 py-2 border-b border-slate-800">
                {t('admin.baselife.traits.colEffects')}
              </th>
              <th className="px-2 py-2 border-b border-slate-800">
                {t('admin.baselife.traits.colDelete')}
              </th>
            </tr>
          </thead>
          <tbody>
            {tr.table.map((row, idx) => (
              <tr
                key={row.id}
                data-testid={`admin-baselife-trait-row-${row.id}`}
                className="border-b border-slate-800/70 odd:bg-slate-950/40"
              >
                <td className="px-2 py-2 align-top">
                  <input
                    type="text"
                    data-testid={`admin-baselife-trait-nameVi-${row.id}`}
                    aria-label={`${row.id} VI`}
                    value={row.nameVi}
                    onChange={(e) =>
                      updateTraitRow(idx, { nameVi: e.target.value })
                    }
                    className="w-36 h-7 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  />
                </td>
                <td className="px-2 py-2 align-top">
                  <input
                    type="text"
                    data-testid={`admin-baselife-trait-nameEn-${row.id}`}
                    aria-label={`${row.id} EN`}
                    value={row.nameEn}
                    onChange={(e) =>
                      updateTraitRow(idx, { nameEn: e.target.value })
                    }
                    className="w-36 h-7 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-200"
                  />
                </td>
                <td className="px-2 py-2 align-top">
                  <select
                    data-testid={`admin-baselife-trait-positive-${row.id}`}
                    value={row.positive ? 'positive' : 'negative'}
                    onChange={(e) =>
                      updateTraitRow(idx, {
                        positive: e.target.value === 'positive',
                      })
                    }
                    className="h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  >
                    <option value="positive">
                      {t('admin.baselife.traits.positiveLabel')}
                    </option>
                    <option value="negative">
                      {t('admin.baselife.traits.negativeLabel')}
                    </option>
                  </select>
                </td>
                <td className="px-2 py-2 align-top min-w-[125px]">
                  <LiveNumberInput
                    testId={`admin-baselife-trait-weight-${row.id}`}
                    value={row.weight}
                    min={0}
                    onCommit={(val) => updateTraitRow(idx, { weight: val })}
                    className="w-16 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100"
                  />
                  <div
                    data-testid={`admin-baselife-trait-weight-ex-${row.id}`}
                    className="text-[10px] text-violet-300 leading-snug mt-0.5 break-words"
                  >
                    {(() => {
                      const w = Math.max(0, row.weight);
                      const pct =
                        totalTraitWeight > 0
                          ? Math.round((w / totalTraitWeight) * 1000) / 10
                          : 0;
                      return t('admin.baselife.traits.weightRowEx', {
                        w: formatNum(w, lang, 0),
                        total: formatNum(totalTraitWeight, lang, 0),
                        pct: formatNum(pct, lang, 1),
                      });
                    })()}
                  </div>
                </td>
                <td className="px-2 py-2 align-top">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-[420px]">
                    {TRAIT_NUMERIC_EFFECT_KEYS.map((key) => {
                      const isFloat = key === 'pirateMult';
                      return (
                        <label
                          key={key}
                          className="inline-flex items-center gap-1 text-[10px] text-slate-400"
                        >
                          <span>{t(`admin.baselife.traits.eff.${key}`)}</span>
                          <OptionalNumberInput
                            testId={`admin-baselife-trait-eff-${row.id}-${key}`}
                            value={row.effects[key]}
                            min={isFloat ? 0 : undefined}
                            step={isFloat ? 0.1 : 1}
                            integer={!isFloat}
                            onCommit={(val) => updateTraitEffect(idx, key, val)}
                            className="w-14 h-7 px-1 rounded border border-slate-700 bg-slate-900 text-[11px] font-mono-nums text-slate-100"
                          />
                        </label>
                      );
                    })}
                    <label className="inline-flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer ml-1">
                      <input
                        type="checkbox"
                        data-testid={`admin-baselife-trait-eff-${row.id}-hiddenFromIntel`}
                        checked={Boolean(row.effects.hiddenFromIntel)}
                        onChange={(e) =>
                          updateTraitEffect(
                            idx,
                            'hiddenFromIntel',
                            e.target.checked
                          )
                        }
                        className="w-3.5 h-3.5 accent-violet-400 cursor-pointer"
                      />
                      <span>{t('admin.baselife.traits.hiddenFromIntel')}</span>
                    </label>
                  </div>
                  <div
                    data-testid={`admin-baselife-trait-eff-ex-${row.id}`}
                    className="text-[10px] text-violet-300 leading-snug mt-1 break-words"
                  >
                    {(() => {
                      const firstKey = TRAIT_NUMERIC_EFFECT_KEYS.find(
                        (k) =>
                          typeof row.effects[k] === 'number' &&
                          row.effects[k] !== 0
                      );
                      if (!firstKey) {
                        return t('admin.baselife.traits.effectRowEmpty');
                      }
                      const val = row.effects[firstKey] as number;
                      const lbl = t(`admin.baselife.traits.eff.${firstKey}`);
                      const valStr =
                        firstKey === 'pirateMult'
                          ? `x${formatNum(val, lang, 2)}`
                          : formatSigned(val, lang, 0);
                      return t('admin.baselife.traits.effectRowEx', {
                        effect: `${lbl} ${valStr}`,
                      });
                    })()}
                  </div>
                </td>
                <td className="px-2 py-2 align-top">
                  <button
                    type="button"
                    data-testid={`admin-baselife-trait-remove-${row.id}`}
                    disabled={tr.table.length <= 1}
                    aria-label={`${t('admin.baselife.traits.colDelete')} ${row.id}`}
                    onClick={() => removeTraitRow(idx)}
                    className={`h-7 px-2 rounded border inline-flex items-center justify-center ${
                      tr.table.length <= 1
                        ? 'border-slate-800 bg-slate-950 text-slate-600 cursor-not-allowed'
                        : 'border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 cursor-pointer'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BaseLifeCapitalScaleBlock({ onFlash }: BaseLifeBlockProps) {
  const { lang, t, cfg, commitConfig } = useBaseLifeConfigEditor(onFlash);
  const applyCapitalScaleToCurrentWorld = useGameStore(
    (s) => s.applyCapitalScaleToCurrentWorld
  );
  const cs = sanitizeCapitalScaleConfig(cfg.capitalScale);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  const updateField = <K extends keyof BaseLifeCapitalScaleConfig>(
    key: K,
    val: BaseLifeCapitalScaleConfig[K]
  ) => {
    commitConfig({
      ...cfg,
      capitalScale: sanitizeCapitalScaleConfig({
        ...cs,
        [key]: val,
      }),
    });
  };

  const resetSection = () => {
    commitConfig(
      {
        ...cfg,
        capitalScale: { ...DEFAULT_BASE_LIFE_CAPITAL_SCALE },
      },
      t('admin.baselife.resetBtn')
    );
  };

  const tiers = cfg.tiers ?? DEFAULT_BASE_LIFE_CONFIG.tiers;
  const maxTierSlots = tiers.reduce(
    (acc, row) => Math.max(acc, Math.max(0, Math.round(row?.slots ?? 0))),
    0
  );
  const tierCap = Math.min(5, Math.max(1, tiers.length));
  const capitalTierRow = tiers[tierCap - 1] ?? tiers[0];
  const baseGarrisonCap = Math.max(0, Math.round(capitalTierRow?.garrisonCap ?? 12));
  const scaledSlots = Math.min(
    cs.slotMax,
    Math.round(maxTierSlots * cs.slotMult)
  );
  const scaledGarrison = Math.round(baseGarrisonCap * cs.gearMult);
  const mkMax = getCapitalMkMax(cfg);
  const mkFloor = getCapitalMkFloor(cfg);
  const mkLabel = formatMkLabel(mkFloor);
  const mkLevel = mkFloor > 0 ? mkFloor * 10 : 1;
  const scaledBuildingCap = Math.round(5 * cs.buildingCapacityMult);

  const handleConfirmApply = () => {
    const count = applyCapitalScaleToCurrentWorld();
    setConfirmOpen(false);
    setAppliedCount(count);
    onFlash?.(t('admin.baselife.capitalScale.applyResult', { count }));
  };

  return (
    <div
      data-testid="admin-baselife-capitalScale-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-3 cursor-pointer flex-1 min-w-[220px]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 leading-snug">
              {t('admin.baselife.capitalScale.enabledLabel')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.baselife.capitalScale.enabledDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-baselife-capitalScale-enabled"
            checked={cs.enabled}
            onChange={(e) => updateField('enabled', e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-teal-400 cursor-pointer shrink-0"
          />
        </label>

        <ResetSectionButton
          testId="admin-baselife-reset-capitalScale"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.slotMult')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-slotMult"
            value={cs.slotMult}
            min={0}
            step={0.5}
            integer={false}
            onCommit={(val) => updateField('slotMult', val)}
          />
          <span
            data-testid="admin-baselife-capitalScale-slotMult-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.capitalScale.slotMultEx', {
              base: formatNum(maxTierSlots, lang, 0),
              mult: formatNum(cs.slotMult, lang, 2),
              total: formatNum(scaledSlots, lang, 0),
              max: formatNum(cs.slotMax, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.slotMax')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-slotMax"
            value={cs.slotMax}
            min={0}
            onCommit={(val) => updateField('slotMax', val)}
          />
          <span
            data-testid="admin-baselife-capitalScale-slotMax-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.capitalScale.slotMaxEx', {
              max: formatNum(cs.slotMax, lang, 0),
              base: formatNum(maxTierSlots, lang, 0),
              mult: formatNum(cs.slotMult, lang, 2),
              total: formatNum(scaledSlots, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.gearMult')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-gearMult"
            value={cs.gearMult}
            min={0}
            integer={false}
            onCommit={(val) => updateField('gearMult', val)}
          />
          <span
            data-testid="admin-baselife-capitalScale-gearMult-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.capitalScale.gearMultEx', {
              base: formatNum(baseGarrisonCap, lang, 0),
              mult: formatNum(cs.gearMult, lang, 2),
              total: formatNum(scaledGarrison, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.gearNeedMult')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-gearNeedMult"
            value={cs.gearNeedMult}
            min={0}
            integer={false}
            onCommit={(val) => updateField('gearNeedMult', val)}
          />
          <span className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words">
            {t('admin.baselife.capitalScale.gearNeedMultEx', {
              base: formatNum(baseGarrisonCap, lang, 0),
              mult: formatNum(cs.gearNeedMult, lang, 2),
              total: formatNum(Math.round(baseGarrisonCap * cs.gearNeedMult), lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.campIncomePct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-campIncomePct"
            value={cs.campIncomePct}
            min={0}
            max={100}
            integer={false}
            onCommit={(val) => updateField('campIncomePct', val)}
          />
          <span className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words">
            {t('admin.baselife.capitalScale.campIncomePctEx', {
              pct: formatNum(cs.campIncomePct, lang, 2),
              total: formatNum(1000 * cs.campIncomePct, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.popCap')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-popCap"
            value={cs.popCap}
            min={0}
            onCommit={(val) => updateField('popCap', val)}
          />
          <span
            data-testid="admin-baselife-capitalScale-popCap-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.capitalScale.popCapEx', {
              cap: formatNum(cs.popCap, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.mkBelowMax')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-mkBelowMax"
            value={cs.mkBelowMax}
            min={0}
            onCommit={(val) => updateField('mkBelowMax', val)}
          />
          <span
            data-testid="admin-baselife-capitalScale-mkBelowMax-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.capitalScale.mkBelowMaxEx', {
              mkMax: formatNum(mkMax, lang, 0),
              below: formatNum(cs.mkBelowMax, lang, 0),
              mkLabel,
              level: formatNum(mkLevel, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.buildingCapacityMult')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-buildingCapacityMult"
            value={cs.buildingCapacityMult}
            min={0}
            integer={false}
            onCommit={(val) => updateField('buildingCapacityMult', val)}
          />
          <span
            data-testid="admin-baselife-capitalScale-buildingCapacityMult-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.capitalScale.buildingCapacityMultEx', {
              mult: formatNum(cs.buildingCapacityMult, lang, 2),
              scaled: formatNum(scaledBuildingCap, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0 sm:col-span-2 lg:col-span-3">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.capitalScale.storageCap')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-capitalScale-storageCap"
            value={cs.storageCap}
            min={0}
            onCommit={(val) => updateField('storageCap', val)}
          />
          <span
            data-testid="admin-baselife-capitalScale-storageCap-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.capitalScale.storageCapEx', {
              cap: formatNum(cs.storageCap, lang, 0),
            })}
          </span>
        </label>
      </div>

      <p
        data-testid="admin-baselife-capitalScale-note"
        className="text-[11px] text-slate-400 leading-snug"
      >
        {t('admin.baselife.capitalScale.note')}
      </p>

      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <button
          type="button"
          data-testid="admin-baselife-capitalScale-apply-btn"
          onClick={() => setConfirmOpen(true)}
          className="min-h-[44px] px-3.5 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-semibold cursor-pointer"
        >
          {t('admin.baselife.capitalScale.applyBtn')}
        </button>

        {appliedCount !== null && (
          <span
            data-testid="admin-baselife-capitalScale-apply-result"
            className="text-xs font-medium text-emerald-300 font-mono-nums"
          >
            {t('admin.baselife.capitalScale.applyResult', {
              count: appliedCount.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US'),
            })}
          </span>
        )}
      </div>

      {confirmOpen && (
        <div
          data-testid="admin-baselife-capitalScale-confirm-dialog"
          role="dialog"
          aria-modal="true"
          aria-label={t('admin.baselife.capitalScale.confirmTitle')}
          className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-700 bg-[#0D1320] p-4 space-y-3 min-w-0">
            <h3 className="text-sm font-bold text-slate-100">
              {t('admin.baselife.capitalScale.confirmTitle')}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('admin.baselife.capitalScale.confirmBody')}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                data-testid="admin-baselife-capitalScale-confirm-no"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {t('admin.baselife.capitalScale.confirmNo')}
              </button>
              <button
                type="button"
                data-testid="admin-baselife-capitalScale-confirm-yes"
                onClick={handleConfirmApply}
                className="min-h-[44px] px-3 rounded-lg border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                {t('admin.baselife.capitalScale.confirmYes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function BaseLifeTradeBlock({ onFlash }: BaseLifeBlockProps) {
  const { t, lang } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const cfg = sanitizeBaseLifeConfig(adminConfig.baseLife);
  const trade = sanitizeBaseLifeTradeConfig(cfg.trade);
  const bands =
    cfg.security.bands.length > 0
      ? cfg.security.bands
      : DEFAULT_BASE_LIFE_CONFIG.security.bands;

  const commitTrade = (nextTrade: BaseLifeTradeConfig) => {
    const sanitized = sanitizeBaseLifeTradeConfig(nextTrade);
    adminUpdateConfig({
      baseLife: sanitizeBaseLifeConfig({
        ...cfg,
        trade: sanitized,
      }),
    });
  };

  const toggleHubType = (bt: BaseType) => {
    const exists = trade.hubTypes.includes(bt);
    const nextHubTypes = exists
      ? trade.hubTypes.filter((x) => x !== bt)
      : [...trade.hubTypes, bt];
    commitTrade({
      ...trade,
      hubTypes: nextHubTypes,
    });
  };

  const tradeStationMult = trade.typeMultPct.trade_station ?? 100;
  const sample3HopBase = trade.baseIncome + 3 * trade.perHopIncome;
  const sample3HopTotal = Math.round(
    (sample3HopBase * tradeStationMult) / 100
  );
  const sample3HopHalf = Math.floor(sample3HopTotal / 2);

  const sample1HopBackbone = trade.baseIncome + trade.perHopIncome;
  const sample1HopFeeder = trade.feederIncome + trade.feederPerHop;
  const sample2HopFeeder = trade.feederIncome + 2 * trade.feederPerHop;
  const sampleAfterPirate = Math.round(
    (sample3HopTotal * trade.pirateOnPathPct) / 100
  );

  return (
    <div
      className="space-y-3 min-w-0"
      data-testid="admin-baselife-trade-block"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-900/60 flex items-start justify-between gap-3 cursor-pointer flex-1 min-w-[220px]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-200">
              {t('admin.baselife.trade.enabledLabel')}
            </div>
            <div className="text-[11px] text-slate-400">
              {t('admin.baselife.trade.enabledDesc')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-baselife-trade-enabled"
            checked={trade.enabled}
            onChange={(e) =>
              commitTrade({ ...trade, enabled: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 accent-cyan-500 cursor-pointer shrink-0"
          />
        </label>

        <button
          type="button"
          data-testid="admin-baselife-trade-reset"
          onClick={() => {
            commitTrade(
              cloneBaseLifeTradeConfig(DEFAULT_BASE_LIFE_TRADE_CONFIG)
            );
            onFlash?.(t('admin.baselife.trade.resetDone'));
          }}
          className="min-h-[44px] px-3 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t('admin.baselife.trade.resetBtn')}
        </button>
      </div>

      <div
        data-testid="admin-baselife-trade-live-formula"
        className="p-2.5 rounded border border-teal-500/30 bg-teal-950/20 text-[11px] text-teal-200 leading-snug font-mono-nums break-words"
      >
        {t('admin.baselife.trade.liveFormula', {
          base: formatNum(trade.baseIncome, lang, 0),
          perHop: formatNum(trade.perHopIncome, lang, 0),
          mult: formatNum(tradeStationMult, lang, 0),
          total: formatNum(sample3HopTotal, lang, 0),
          half: formatNum(sample3HopHalf, lang, 0),
        })}
      </div>

      {/* Hub base types */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div>
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.baselife.trade.hubTypesTitle')}
          </div>
          <div className="text-[11px] text-slate-400">
            {t('admin.baselife.trade.hubTypesDesc')}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_BASE_TYPES.map((bt) => {
            const active = trade.hubTypes.includes(bt);
            const labelKey =
              `admin.reinforcements.baseType.${bt}` as TranslationKey;
            return (
              <button
                key={bt}
                type="button"
                data-testid={`admin-baselife-trade-hub-${bt}`}
                onClick={() => toggleHubType(bt)}
                className={`min-h-[36px] px-2.5 py-1 rounded border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && <Check className="w-3 h-3 shrink-0" />}
                <span>{t(labelKey)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main numeric settings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.maxRouteHops')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-maxRouteHops"
            value={trade.maxRouteHops}
            min={0}
            max={TRADE_MAX_NUMBER}
            onCommit={(val) => commitTrade({ ...trade, maxRouteHops: val })}
          />
          <span
            data-testid="admin-baselife-trade-maxRouteHops-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {trade.maxRouteHops === 0
              ? t('admin.baselife.trade.maxRouteHopsExUnlimited')
              : t('admin.baselife.trade.maxRouteHopsEx', {
                  hops: formatNum(trade.maxRouteHops, lang, 0),
                  over: formatNum(trade.maxRouteHops + 1, lang, 0),
                })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.baseIncome')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-baseIncome"
            value={trade.baseIncome}
            min={0}
            max={TRADE_MAX_NUMBER}
            onCommit={(val) => commitTrade({ ...trade, baseIncome: val })}
          />
          <span
            data-testid="admin-baselife-trade-baseIncome-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.trade.baseIncomeEx', {
              val: formatNum(sample1HopBackbone, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.perHopIncome')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-perHopIncome"
            value={trade.perHopIncome}
            min={0}
            max={TRADE_MAX_NUMBER}
            onCommit={(val) => commitTrade({ ...trade, perHopIncome: val })}
          />
          <span
            data-testid="admin-baselife-trade-perHopIncome-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.trade.perHopIncomeEx', {
              hopBonus: formatNum(3 * trade.perHopIncome, lang, 0),
              total: formatNum(sample3HopBase, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.feederIncome')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-feederIncome"
            value={trade.feederIncome}
            min={0}
            max={TRADE_MAX_NUMBER}
            onCommit={(val) => commitTrade({ ...trade, feederIncome: val })}
          />
          <span
            data-testid="admin-baselife-trade-feederIncome-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.trade.feederIncomeEx', {
              val: formatNum(sample1HopFeeder, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.feederPerHop')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-feederPerHop"
            value={trade.feederPerHop}
            min={0}
            max={TRADE_MAX_NUMBER}
            onCommit={(val) => commitTrade({ ...trade, feederPerHop: val })}
          />
          <span
            data-testid="admin-baselife-trade-feederPerHop-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.trade.feederPerHopEx', {
              total: formatNum(sample2HopFeeder, lang, 0),
              half: formatNum(Math.floor(sample2HopFeeder / 2), lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.tradeStationMultPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-tradeStationMultPct"
            value={tradeStationMult}
            min={0}
            max={TRADE_MAX_NUMBER}
            onCommit={(val) =>
              commitTrade({
                ...trade,
                typeMultPct: {
                  ...trade.typeMultPct,
                  trade_station: val,
                },
              })
            }
          />
          <span
            data-testid="admin-baselife-trade-tradeStationMultPct-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.trade.tradeStationMultPctEx', {
              mult: formatNum(tradeStationMult, lang, 0),
              total: formatNum(sample3HopTotal, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.pirateOnPathPct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-pirateOnPathPct"
            value={trade.pirateOnPathPct}
            min={0}
            max={100}
            onCommit={(val) => commitTrade({ ...trade, pirateOnPathPct: val })}
          />
          <span
            data-testid="admin-baselife-trade-pirateOnPathPct-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.trade.pirateOnPathPctEx', {
              sample: formatNum(sample3HopTotal, lang, 0),
              after: formatNum(sampleAfterPirate, lang, 0),
              pct: formatNum(trade.pirateOnPathPct, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.trade.pirateWeightOnRoutePct')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-trade-pirateWeightOnRoutePct"
            value={trade.pirateWeightOnRoutePct}
            min={0}
            max={TRADE_MAX_NUMBER}
            onCommit={(val) =>
              commitTrade({ ...trade, pirateWeightOnRoutePct: val })
            }
          />
          <span
            data-testid="admin-baselife-trade-pirateWeightOnRoutePct-ex"
            className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
          >
            {t('admin.baselife.trade.pirateWeightOnRoutePctEx', {
              mult: formatNum(trade.pirateWeightOnRoutePct / 100, lang, 2),
            })}
          </span>
        </label>
      </div>

      {/* Security band multipliers */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.baselife.trade.bandMultTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 min-w-0">
          {bands.map((band) => {
            const pct = trade.bandMultPct[band.key] ?? 100;
            const bandName = lang === 'en' ? band.labelEn : band.labelVi;
            const after = Math.round((sample3HopTotal * pct) / 100);
            return (
              <label
                key={band.key}
                className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 block min-w-0"
              >
                <span className="text-[11px] font-medium text-slate-300 block">
                  {bandName} (%)
                </span>
                <LiveNumberInput
                  testId={`admin-baselife-trade-band-${band.key}`}
                  value={pct}
                  min={0}
                  max={100}
                  onCommit={(val) =>
                    commitTrade({
                      ...trade,
                      bandMultPct: {
                        ...trade.bandMultPct,
                        [band.key]: val,
                      },
                    })
                  }
                />
                <span
                  data-testid={`admin-baselife-trade-band-${band.key}-ex`}
                  className="text-[10px] text-teal-300 block leading-snug font-mono-nums break-words"
                >
                  {t('admin.baselife.trade.bandMultEx', {
                    sample: formatNum(sample3HopTotal, lang, 0),
                    band: bandName,
                    after: formatNum(after, lang, 0),
                    pct: formatNum(pct, lang, 0),
                  })}
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}


