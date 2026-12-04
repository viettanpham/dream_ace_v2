import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DOMAIN_COLOR,
  DOMAIN_LABEL,
  getRosterById,
  getRosterGroup,
  type RosterVssManager,
} from '../../data/characterRoster';
import { DEFAULT_MANAGER_EFFECTS } from '../../data/managerEffects';
import {
  EFFECT_KEYS,
  formatEffectRow,
  getEffectKeyMeta,
} from '../../engine/baseEffects';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import {
  cloneNationConfig,
  DEFAULT_NATION_CONFIG,
  sanitizeNationConfig,
} from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  NationConfig,
  NationDomain,
  NationManagersConfig,
  NationPolicyEffect,
  NationSwitchesConfig,
} from '../../types/game';

interface NationBlockProps {
  onFlash?: (msg: string) => void;
}

const MAX_ADMIN_COUNT = 999999999;

const SWITCH_KEYS: readonly (keyof NationSwitchesConfig)[] = [
  'managers',
  'hr',
  'subsidyInbox',
  'withdraw',
  'policies',
  'council',
  'enemyLeaders',
  'enemyManagers',
];

const DOMAIN_ORDER: readonly NationDomain[] = [
  'military',
  'economy',
  'logistics',
  'civil',
  'intel',
];

function formatNum(val: number, lang: 'vi' | 'en', maxDecimals = 2): string {
  const rounded = Number(val.toFixed(maxDecimals));
  if (Number.isInteger(rounded)) {
    return rounded.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  }
  const str = String(rounded);
  return lang === 'vi' ? str.replace('.', ',') : str;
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

function useNationConfigEditor(onFlash?: (msg: string) => void) {
  const { lang, t } = useI18n();
  const rawNation = useGameStore((s) => s.adminConfig.nation);
  const rawBaseLife = useGameStore((s) => s.adminConfig.baseLife);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const cfg = sanitizeNationConfig(rawNation);
  const baseLifeCfg = sanitizeBaseLifeConfig(rawBaseLife);

  const commitConfig = (next: NationConfig, flashMsg?: string) => {
    adminUpdateConfig({
      nation: sanitizeNationConfig(next),
    });
    if (flashMsg) onFlash?.(flashMsg);
  };

  return { lang, t, cfg, baseLifeCfg, commitConfig };
}

export function NationSwitchesBlock({ onFlash }: NationBlockProps) {
  const { t, cfg, commitConfig } = useNationConfigEditor(onFlash);

  const toggleSwitch = (key: keyof NationSwitchesConfig, checked: boolean) => {
    commitConfig({
      ...cfg,
      switches: {
        ...cfg.switches,
        [key]: checked,
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        switches: def.switches,
      },
      t('admin.nation.resetBtn')
    );
  };

  return (
    <div data-testid="admin-nation-switches-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.switches.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-switches"
          label={t('admin.nation.resetBtn')}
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
                  {t(`admin.nation.switches.${key}`)}
                </div>
                <div className="text-[11px] text-slate-400 leading-snug">
                  {t('admin.nation.switchHintOff')}
                </div>
              </div>
              <input
                type="checkbox"
                data-testid={`admin-nation-switch-${key}`}
                checked={checked}
                onChange={(e) => toggleSwitch(key, e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-indigo-400 cursor-pointer shrink-0"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function NationHrBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, baseLifeCfg, commitConfig } = useNationConfigEditor(onFlash);
  const m = cfg.managers;

  const updateManagers = (patch: Partial<NationManagersConfig>) => {
    commitConfig({
      ...cfg,
      managers: {
        ...cfg.managers,
        ...patch,
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        managers: def.managers,
      },
      t('admin.nation.resetBtn')
    );
  };

  const seats = m.seatsByTier;
  const t1 = seats[0] ?? 1;
  const t2 = seats[1] ?? 1;
  const t3 = seats[2] ?? 1;
  const t4 = seats[3] ?? 1;
  const t5 = seats[4] ?? 3;
  const sameNonCap = t1 === t2 && t2 === t3 && t3 === t4;
  const seatsExample = sameNonCap
    ? t('admin.nation.hr.seatsEx', { capital: t5, other: t1 })
    : t('admin.nation.hr.seatsExMixed', { t1, t2, t3, t4, t5 });

  const gideon = getRosterById('m01-gideon');
  const gideonFull = gideon && 'salary' in gideon ? gideon.salary : 1500;
  const gideonReserve = Math.round((gideonFull * m.reserveSalaryPct) / 100);

  const keepCr = Math.round((100000 * m.autoHireKeepFundPct) / 100);
  const spendCr = Math.max(0, 100000 - keepCr);

  const totalNeedWeight = DOMAIN_ORDER.reduce(
    (acc, d) => acc + Math.max(0, m.needWeights[d] ?? 0),
    0
  );

  return (
    <div data-testid="admin-nation-hr-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.hr.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-hr"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      {/* Seats per tier */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.nation.hr.seatsTitle')}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 min-w-0">
          {m.seatsByTier.map((val, idx) => {
            const tierRow = baseLifeCfg.tiers[idx];
            const tierLabel = tierRow
              ? lang === 'en'
                ? tierRow.nameEn
                : tierRow.nameVi
              : `Tier ${idx + 1}`;
            return (
              <label
                key={idx}
                className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 block min-w-0"
              >
                <span className="text-[11px] font-medium text-slate-300 block truncate">
                  {tierLabel}
                </span>
                <LiveNumberInput
                  testId={`admin-nation-hr-seat-${idx}`}
                  value={val}
                  min={0}
                  max={MAX_ADMIN_COUNT}
                  ariaLabel={tierLabel}
                  onCommit={(nextVal) => {
                    const nextSeats = [...m.seatsByTier];
                    nextSeats[idx] = nextVal;
                    updateManagers({ seatsByTier: nextSeats });
                  }}
                />
              </label>
            );
          })}
        </div>
        <div
          data-testid="admin-nation-hr-seats-example"
          className="text-[11px] text-indigo-300 leading-snug"
        >
          {seatsExample}
        </div>
      </div>

      {/* HR numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.hr.candidatesPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-nation-hr-candidatesPerMonth"
            value={m.candidatesPerMonth}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(val) => updateManagers({ candidatesPerMonth: val })}
          />
          <span className="text-[10px] text-indigo-300 block leading-snug">
            {t('admin.nation.hr.candidatesPerMonthEx', {
              n: formatNum(m.candidatesPerMonth, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.hr.reserveSalaryPct')}
          </span>
          <LiveNumberInput
            testId="admin-nation-hr-reserveSalaryPct"
            value={m.reserveSalaryPct}
            min={0}
            max={100}
            onCommit={(val) => updateManagers({ reserveSalaryPct: val })}
          />
          <span
            data-testid="admin-nation-hr-reserve-example"
            className="text-[10px] text-indigo-300 block leading-snug"
          >
            {t('admin.nation.hr.reserveSalaryPctEx', {
              pct: m.reserveSalaryPct,
              full: formatNum(gideonFull, lang, 0),
              pay: formatNum(gideonReserve, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.hr.transferDays')}
          </span>
          <LiveNumberInput
            testId="admin-nation-hr-transferDays"
            value={m.transferDays}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(val) => updateManagers({ transferDays: val })}
          />
          <span className="text-[10px] text-indigo-300 block leading-snug">
            {t('admin.nation.hr.transferDaysEx', {
              days: formatNum(m.transferDays, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.hr.unpaidMonthsToLeave')}
          </span>
          <LiveNumberInput
            testId="admin-nation-hr-unpaidMonthsToLeave"
            value={m.unpaidMonthsToLeave}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(val) => updateManagers({ unpaidMonthsToLeave: val })}
          />
          <span className="text-[10px] text-indigo-300 block leading-snug">
            {t('admin.nation.hr.unpaidMonthsToLeaveEx', {
              months: formatNum(m.unpaidMonthsToLeave, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.hr.autoHireKeepFundPct')}
          </span>
          <LiveNumberInput
            testId="admin-nation-hr-autoHireKeepFundPct"
            value={m.autoHireKeepFundPct}
            min={0}
            max={100}
            onCommit={(val) => updateManagers({ autoHireKeepFundPct: val })}
          />
          <span className="text-[10px] text-indigo-300 block leading-snug">
            {t('admin.nation.hr.autoHireKeepFundPctEx', {
              pct: m.autoHireKeepFundPct,
              keep: formatNum(keepCr, lang, 0),
              spend: formatNum(spendCr, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2.5 cursor-pointer min-w-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 leading-snug">
              {t('admin.nation.hr.autoAssign')}
            </div>
            <div className="text-[10px] text-indigo-300 leading-snug mt-1">
              {m.autoAssign
                ? t('admin.nation.hr.autoAssignOnHint')
                : t('admin.nation.hr.autoAssignOffHint')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-nation-hr-autoAssign"
            checked={m.autoAssign}
            onChange={(e) => updateManagers({ autoAssign: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-indigo-400 cursor-pointer shrink-0"
          />
        </label>
      </div>

      {/* Need weights */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.nation.hr.needWeightsTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0">
          {DOMAIN_ORDER.map((domain) => {
            const val = m.needWeights[domain] ?? 0;
            const share =
              totalNeedWeight > 0
                ? Math.round((val / totalNeedWeight) * 100)
                : 0;
            const label = DOMAIN_LABEL[domain][lang];
            const color = DOMAIN_COLOR[domain];
            return (
              <label
                key={domain}
                className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 block min-w-0"
              >
                <span
                  className="text-[11px] font-semibold block truncate"
                  style={{ color }}
                >
                  {label}
                </span>
                <LiveNumberInput
                  testId={`admin-nation-hr-needWeight-${domain}`}
                  value={val}
                  min={0}
                  max={MAX_ADMIN_COUNT}
                  step={0.1}
                  integer={false}
                  ariaLabel={label}
                  onCommit={(nextVal) =>
                    updateManagers({
                      needWeights: {
                        ...m.needWeights,
                        [domain]: nextVal,
                      },
                    })
                  }
                />
                <span className="text-[10px] text-indigo-300 block leading-snug">
                  {t('admin.nation.hr.needWeightEx', {
                    val: formatNum(val, lang, 2),
                    share,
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

export function NationManagerEffectsBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const managers = getRosterGroup('vss_manager') as RosterVssManager[];

  const setManagerRows = (code: string, rows: NationPolicyEffect[]) => {
    commitConfig({
      ...cfg,
      managerEffects: {
        ...cfg.managerEffects,
        [code]: rows,
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        managerEffects: def.managerEffects,
      },
      t('admin.nation.resetBtn')
    );
  };

  return (
    <div
      data-testid="admin-nation-manager-effects-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-nation-manager-effects-note"
          className="text-[11px] text-slate-400"
        >
          {t('admin.nation.managerEffects.enemyMirrorNote')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-managerEffects"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="text-[11px] font-semibold text-slate-300">
        {t('admin.nation.managerEffects.count', { count: managers.length })}
      </div>

      <div
        data-testid="admin-nation-manager-effects-scroll"
        className="max-h-[480px] overflow-y-auto overflow-x-auto rounded border border-slate-800 bg-slate-950/30 p-2 min-w-0"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 min-w-0">
          {managers.map((mgr) => {
            const rows =
              cfg.managerEffects?.[mgr.code] ??
              DEFAULT_MANAGER_EFFECTS[mgr.code] ??
              [];
            const domainColor = DOMAIN_COLOR[mgr.domain];
            const domainLabel = DOMAIN_LABEL[mgr.domain][lang];

            return (
              <div
                key={mgr.code}
                data-testid={`admin-nation-manager-card-${mgr.code}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/70 space-y-2 min-w-0"
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 shrink-0">
                      {mgr.code}
                    </span>
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {mgr.name}
                    </span>
                  </div>
                  <span
                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 border"
                    style={{
                      color: domainColor,
                      borderColor: `${domainColor}55`,
                      backgroundColor: `${domainColor}18`,
                    }}
                  >
                    {domainLabel}
                  </span>
                </div>

                {rows.length === 0 ? (
                  <div className="text-[11px] text-slate-500 italic">
                    {t('admin.nation.managerEffects.empty')}
                  </div>
                ) : (
                  <div className="space-y-1.5 min-w-0">
                    {rows.map((row, idx) => {
                      const meta = getEffectKeyMeta(row.key);
                      const isLater = meta?.status === 'later';
                      const step = meta?.unit === 'x' ? 0.1 : 1;
                      return (
                        <div
                          key={`${mgr.code}-${idx}`}
                          className="space-y-0.5 min-w-0"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <select
                              data-testid={`admin-nation-mgr-eff-key-${mgr.code}-${idx}`}
                              aria-label={`${mgr.code} effect ${idx + 1} key`}
                              value={row.key}
                              onChange={(e) => {
                                const nextRows = rows.map((r, rIdx) =>
                                  rIdx === idx
                                    ? { ...r, key: e.target.value }
                                    : r
                                );
                                setManagerRows(mgr.code, nextRows);
                              }}
                              className="flex-1 min-w-0 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-100"
                            >
                              {EFFECT_KEYS.map((eff) => {
                                const lbl =
                                  lang === 'en' ? eff.labelEn : eff.labelVi;
                                const optionText =
                                  eff.status === 'later'
                                    ? `${lbl} (${t('admin.nation.managerEffects.laterTag')})`
                                    : lbl;
                                return (
                                  <option key={eff.key} value={eff.key}>
                                    {optionText}
                                  </option>
                                );
                              })}
                            </select>

                            <LiveNumberInput
                              testId={`admin-nation-mgr-eff-val-${mgr.code}-${idx}`}
                              ariaLabel={`${mgr.code} effect ${idx + 1} value`}
                              value={row.value}
                              min={-MAX_ADMIN_COUNT}
                              max={MAX_ADMIN_COUNT}
                              step={step}
                              integer={false}
                              onCommit={(val) => {
                                const nextRows = rows.map((r, rIdx) =>
                                  rIdx === idx ? { ...r, value: val } : r
                                );
                                setManagerRows(mgr.code, nextRows);
                              }}
                              className="w-16 sm:w-20 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100 shrink-0"
                            />

                            <button
                              type="button"
                              data-testid={`admin-nation-mgr-eff-del-${mgr.code}-${idx}`}
                              aria-label={`${t('admin.nation.managerEffects.deleteLabel')} ${mgr.code} ${idx + 1}`}
                              onClick={() => {
                                const nextRows = rows.filter(
                                  (_, rIdx) => rIdx !== idx
                                );
                                setManagerRows(mgr.code, nextRows);
                              }}
                              className="h-7 px-2 rounded border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 inline-flex items-center justify-center cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="text-[10px] text-indigo-300 leading-snug">
                            {formatEffectRow(row, lang)}
                            {isLater
                              ? ` (${t('admin.nation.managerEffects.laterTag')})`
                              : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-0.5 flex justify-end">
                  <button
                    type="button"
                    data-testid={`admin-nation-mgr-eff-add-${mgr.code}`}
                    onClick={() => {
                      const nextRows: NationPolicyEffect[] = [
                        ...rows,
                        { key: EFFECT_KEYS[0].key, value: 0 },
                      ];
                      setManagerRows(mgr.code, nextRows);
                    }}
                    className="h-7 px-2 rounded border border-indigo-500/50 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>{t('admin.nation.managerEffects.addBtn')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
