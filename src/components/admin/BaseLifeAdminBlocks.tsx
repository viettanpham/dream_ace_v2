import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  cloneBaseLifeConfig,
  DEFAULT_BASE_LIFE_CONFIG,
  sanitizeBaseLifeConfig,
} from '../../engine/baseLifeConfig';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  BaseLifeConfig,
  BaseLifeSecurityBand,
  BaseLifeSecurityJumpsConfig,
  BaseLifeSwitchesConfig,
  BaseLifeTierConfig,
  BaseType,
} from '../../types/game';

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
            popCap: formatNum(tier3.popCap, lang),
          })}
        </div>
        <ResetSectionButton
          testId="admin-baselife-reset-tiers"
          label={t('admin.baselife.resetBtn')}
          onClick={resetSection}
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
                <td className="py-1.5 px-2 w-28">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-popCap`}
                    value={row.popCap}
                    min={0}
                    step={500}
                    onCommit={(val) => updateTierField(idx, 'popCap', val)}
                  />
                </td>
                <td className="py-1.5 px-2 w-24">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-incomeMultPct`}
                    value={row.incomeMultPct}
                    min={0}
                    onCommit={(val) =>
                      updateTierField(idx, 'incomeMultPct', val)
                    }
                  />
                </td>
                <td className="py-1.5 px-2 w-24">
                  <LiveNumberInput
                    testId={`admin-baselife-tier-${idx}-siegeHpMultPct`}
                    value={row.siegeHpMultPct}
                    min={0}
                    onCommit={(val) =>
                      updateTierField(idx, 'siegeHpMultPct', val)
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.baselife.tiers.startTierTitle')}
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
  const tier3PopCap = cfg.tiers[2]?.popCap ?? DEFAULT_BASE_LIFE_CONFIG.tiers[2].popCap;
  const netPct = pop.birthPctPerDay - pop.deathPctPerDay + pop.migrationPctPerDay;
  const deltaPeople = Math.round((tier3PopCap * netPct) / 100);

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
            popCap: formatNum(tier3PopCap, lang),
            sign: netPct > 0 ? '+' : netPct < 0 ? '−' : '',
            netPct: formatNum(Math.abs(netPct), lang),
            delta: formatNum(Math.abs(deltaPeople), lang),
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
            {t('admin.baselife.population.birthPctPerDay')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-birthPctPerDay"
            value={pop.birthPctPerDay}
            min={0}
            max={100}
            step={0.1}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, birthPctPerDay: val },
              })
            }
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.birthEx', {
              pct: formatNum(pop.birthPctPerDay, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.deathPctPerDay')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-deathPctPerDay"
            value={pop.deathPctPerDay}
            min={0}
            max={100}
            step={0.1}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, deathPctPerDay: val },
              })
            }
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.deathEx', {
              pct: formatNum(pop.deathPctPerDay, lang),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.baselife.population.migrationPctPerDay')}
          </span>
          <LiveNumberInput
            testId="admin-baselife-pop-migrationPctPerDay"
            value={pop.migrationPctPerDay}
            min={0}
            max={100}
            step={0.1}
            integer={false}
            onCommit={(val) =>
              commitConfig({
                ...cfg,
                population: { ...pop, migrationPctPerDay: val },
              })
            }
          />
          <span className="text-[10px] text-lime-300 block leading-snug">
            {t('admin.baselife.population.migrationEx', {
              pct: formatNum(pop.migrationPctPerDay, lang),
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
          {t('admin.baselife.security.liveExample', {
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

      {/* 8-row band table */}
      <div className="space-y-1.5 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.baselife.security.bandsHeading')}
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
                  <td className="py-1.5 px-2 w-20">
                    <LiveNumberInput
                      testId={`admin-baselife-band-${band.key}-min`}
                      ariaLabel={`band-${idx}-min`}
                      value={band.min}
                      min={0}
                      max={100}
                      onCommit={(val) => updateBandField(band.key, 'min', val)}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-28">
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
                  <td className="py-1.5 px-2 w-24">
                    <LiveNumberInput
                      testId={`admin-baselife-band-${band.key}-allyShips`}
                      value={band.allyShips}
                      min={-100}
                      max={100}
                      onCommit={(val) =>
                        updateBandField(band.key, 'allyShips', val)
                      }
                    />
                  </td>
                  <td className="py-1.5 px-2 w-24">
                    <LiveNumberInput
                      testId={`admin-baselife-band-${band.key}-enemyShipPct`}
                      value={band.enemyShipPct}
                      min={-100}
                      max={100}
                      onCommit={(val) =>
                        updateBandField(band.key, 'enemyShipPct', val)
                      }
                    />
                  </td>
                  <td className="py-1.5 px-2 w-24">
                    <LiveNumberInput
                      testId={`admin-baselife-band-${band.key}-enemyGear`}
                      value={band.enemyGear}
                      min={-99}
                      max={99}
                      onCommit={(val) =>
                        updateBandField(band.key, 'enemyGear', val)
                      }
                    />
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
