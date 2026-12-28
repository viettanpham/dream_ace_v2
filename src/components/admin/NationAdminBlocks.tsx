import { useEffect, useState } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DOMAIN_COLOR,
  DOMAIN_LABEL,
  getRosterById,
  getRosterGroup,
  type RosterEnemyLeader,
  type RosterVssManager,
} from '../../data/characterRoster';
import { DEFAULT_MANAGER_EFFECTS } from '../../data/managerEffects';
import {
  EFFECT_KEYS,
  formatEffectRow,
  getEffectKeyMeta,
} from '../../engine/baseEffects';
import { sanitizeBaseLifeConfig } from '../../engine/baseLifeConfig';
import { getWpExchangeStatus } from '../../engine/battleFund';
import {
  cloneNationConfig,
  cloneNationInitConfig,
  DEFAULT_INTEL_FEATURES,
  DEFAULT_NATION_CONFIG,
  DEFAULT_NATION_ENEMY_ECONOMY,
  DEFAULT_NATION_INIT_CONFIG,
  INTEL_FEATURE_KEYS,
  sanitizeNationConfig,
  sanitizeNationInitConfig,
} from '../../engine/nationConfig';
import {
  cloneStorytellerConfig,
  DEFAULT_STORYTELLER_CONFIG,
  getPilotStorytellerState,
  sanitizeStorytellerConfig,
  STORYTELLER_POSTURE_POLICY_IDS,
} from '../../engine/worldOps';
import {
  cloneSupplyConvoysConfig,
  DEFAULT_SUPPLY_CONVOYS_CONFIG,
  sanitizeSupplyConvoysConfig,
} from '../../engine/supplyConvoys';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { NumberTextInput } from '../NumberTextInput';
import { AdminFieldHint } from './AdminFieldHint';
import { AdminSection, useAdminSections } from './AdminSection';
import type {
  BattleKind,
  EnemyDoctrineReserveKey,
  EnemyLeaderPolicyProfile,
  IntelFeatureKey,
  NationBattleFundConfig,
  NationCentralBudgetConfig,
  NationConfig,
  NationCouncilConfig,
  NationDomain,
  NationEnemyEconomyConfig,
  NationInboxActionKey,
  NationInboxConfig,
  NationInitConfig,
  NationIntelFeatureRow,
  NationManagersConfig,
  NationPolicyDef,
  NationPolicyEffect,
  NationRiskLevel,
  NationSwitchesConfig,
  NationWithdrawConfig,
  NationWpExchangeConfig,
  PolicyGroup,
  StorytellerConfig,
  StorytellerMode,
  SupplyConvoyAmbushByBand,
  SupplyConvoysConfig,
  WorldOpFaction,
  WorldOpKind,
  WorldOpRowConfig,
} from '../../types/game';

interface NationBlockProps {
  onFlash?: (msg: string) => void;
  onOpenBattleSize?: () => void;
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
  'battleFund',
  'wpExchange',
  'intelMerchant',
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

function buildEffectLiveExample(
  row: NationPolicyEffect,
  scope: 'manager' | 'policy',
  lang: 'vi' | 'en',
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
): string {
  const formatted = formatEffectRow(row, lang);
  const meta = getEffectKeyMeta(row.key);
  const val = Number.isFinite(row.value) ? row.value : 0;
  const isLater = meta?.status === 'later';
  let result = '';
  if (meta?.unit === '%') {
    const afterPct = formatNum(100 + val, lang, 2);
    result = `100% → ${afterPct}%`;
  } else if (meta?.unit === 'x') {
    const afterX = formatNum(100 * val, lang, 2);
    result = `100 x ${formatNum(val, lang, 2)} = ${afterX}`;
  } else {
    const sign = val > 0 ? '+' : '';
    const unitDisplay =
      lang === 'en'
        ? meta?.unit === 'ngày'
          ? 'd'
          : meta?.unit === 'điểm'
            ? 'pts'
            : ''
        : (meta?.unit ?? '');
    result = `${sign}${formatNum(val, lang, 2)}${unitDisplay ? ` ${unitDisplay}` : ''}`;
  }
  const tplKey: TranslationKey =
    scope === 'manager'
      ? 'admin.nation.managerEffects.liveRowEx'
      : 'admin.nation.policies.liveRowEx';
  const baseText = t(tplKey, { effect: formatted, result });
  return isLater ? `${baseText} (${t('admin.nation.managerEffects.laterTag')})` : baseText;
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
        if (
          trimmed === '' ||
          trimmed === '-' ||
          (!integer && (trimmed.endsWith('.') || trimmed.endsWith(',')))
        ) {
          return;
        }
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
                <AdminFieldHint
                  testId={`admin-hint-nation-switches-${key}`}
                  text={t(`admin.hint.nation-switches.${key}`)}
                />
                <div className="text-[11px] text-slate-400 leading-snug">
                  {t('admin.nation.switchHintOff')}
                </div>
                {key === 'battleFund' && (
                  <div className="text-[11px] text-amber-300/90 leading-snug">
                    {t('admin.nation.switches.battleFundNeedsEconomy')}
                  </div>
                )}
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
        <div>
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.nation.hr.seatsTitle')}
          </div>
          <AdminFieldHint
            testId="admin-hint-nation-hr-seatsByTier"
            text={t('admin.hint.nation-hr.seatsByTier')}
          />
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
        <div>
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.nation.hr.needWeightsTitle')}
          </div>
          <AdminFieldHint
            testId="admin-hint-nation-hr-needWeights"
            text={t('admin.hint.nation-hr.needWeights')}
          />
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
                          <div
                            data-testid={`admin-nation-mgr-eff-live-${mgr.code}-${idx}`}
                            className="text-[10px] text-indigo-200/90 leading-snug break-words"
                          >
                            {buildEffectLiveExample(row, 'manager', lang, t)}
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

// ---------- NAT-10b SHARED HELPERS & CONSTANTS ----------

const INBOX_ACTION_KEYS: readonly NationInboxActionKey[] = [
  'subsidy_over_cap',
  'evacuate_base',
  'refugee_relocation',
  'counter_offensive',
  'tax_change',
  'transfer_over_cap',
  'council_policy',
  'general_offensive',
  'abandon_base',
  'national_policy_change',
  'peace_truce',
  'spend_over_half_fund',
];

const RISK_LEVELS: readonly NationRiskLevel[] = ['safe', 'medium', 'danger'];
const MAX_EFFECT_ROWS = 15;
const MAX_POLICIES = 20;
const MAX_ENEMY_NAMES = 30;

interface EffectRowsEditorProps {
  idPrefix: string;
  rows: readonly NationPolicyEffect[];
  emptyText: string;
  onChange: (nextRows: NationPolicyEffect[]) => void;
  showLiveExample?: boolean;
}

function EffectRowsEditor({
  idPrefix,
  rows,
  emptyText,
  onChange,
  showLiveExample = false,
}: EffectRowsEditorProps) {
  const { lang, t } = useI18n();

  return (
    <div className="space-y-1.5 min-w-0">
      {rows.length === 0 ? (
        <div className="text-[11px] text-slate-500 italic">{emptyText}</div>
      ) : (
        <div className="space-y-1.5 min-w-0">
          {rows.map((row, idx) => {
            const meta = getEffectKeyMeta(row.key);
            const isLater = meta?.status === 'later';
            const step = meta?.unit === 'x' ? 0.1 : 1;
            return (
              <div key={`${idPrefix}-${idx}`} className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <select
                    data-testid={`${idPrefix}-key-${idx}`}
                    aria-label={`${idPrefix} effect ${idx + 1} key`}
                    value={row.key}
                    onChange={(e) => {
                      const nextRows = rows.map((r, rIdx) =>
                        rIdx === idx ? { ...r, key: e.target.value } : r
                      );
                      onChange(nextRows);
                    }}
                    className="flex-1 min-w-[140px] h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-100"
                  >
                    {EFFECT_KEYS.map((eff) => {
                      const lbl = lang === 'en' ? eff.labelEn : eff.labelVi;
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
                    testId={`${idPrefix}-val-${idx}`}
                    ariaLabel={`${idPrefix} effect ${idx + 1} value`}
                    value={row.value}
                    step={step}
                    integer={false}
                    onCommit={(val) => {
                      const nextRows = rows.map((r, rIdx) =>
                        rIdx === idx ? { ...r, value: val } : r
                      );
                      onChange(nextRows);
                    }}
                    className="w-16 sm:w-20 h-7 px-1.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100 shrink-0"
                  />

                  <button
                    type="button"
                    data-testid={`${idPrefix}-del-${idx}`}
                    aria-label={`${t('admin.nation.managerEffects.deleteLabel')} ${idx + 1}`}
                    onClick={() => {
                      const nextRows = rows.filter((_, rIdx) => rIdx !== idx);
                      onChange(nextRows);
                    }}
                    className="h-7 px-2 rounded border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="text-[10px] text-teal-300 leading-snug">
                  {formatEffectRow(row, lang)}
                  {isLater ? ` (${t('admin.nation.managerEffects.laterTag')})` : ''}
                </div>
                {showLiveExample && (
                  <div
                    data-testid={`${idPrefix}-live-${idx}`}
                    className="text-[10px] text-teal-200/90 leading-snug break-words"
                  >
                    {buildEffectLiveExample(row, 'policy', lang, t)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {rows.length < MAX_EFFECT_ROWS && (
        <div>
          <button
            type="button"
            data-testid={`${idPrefix}-add`}
            onClick={() => {
              onChange([...rows, { key: EFFECT_KEYS[0].key, value: 0 }]);
            }}
            className="h-7 px-2 rounded border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            <span>{t('admin.nation.managerEffects.addBtn')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- NAT-10b ITEM 1: Ngân khố & hộp thư ----------

export function NationInboxAutoBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const inbox = cfg.inbox;

  const updateInbox = (patch: Partial<NationInboxConfig>) => {
    commitConfig({
      ...cfg,
      inbox: {
        ...cfg.inbox,
        ...patch,
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    updateInbox({
      autoMaxPctOfFund: def.inbox.autoMaxPctOfFund,
      reservePct: def.inbox.reservePct,
      deadlineDaysByKind: def.inbox.deadlineDaysByKind,
      historySize: def.inbox.historySize,
    });
    onFlash?.(t('admin.nation.resetBtn'));
  };

  const sampleAutoMax = Math.round((100000 * inbox.autoMaxPctOfFund) / 100);
  const sampleReserve = Math.round((100000 * inbox.reservePct) / 100);

  return (
    <div data-testid="admin-nation-inbox-auto-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-nation-inbox-auto-banner"
          className="text-[11px] font-medium text-amber-300"
        >
          {t('admin.nation.inboxAuto.bannerEx', {
            autoMax: formatNum(sampleAutoMax, lang, 0),
            reserve: formatNum(sampleReserve, lang, 0),
          })}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-inboxAuto"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.inboxAuto.autoMaxPct')}
          </span>
          <LiveNumberInput
            testId="admin-nation-inbox-autoMaxPct"
            value={inbox.autoMaxPctOfFund}
            min={0}
            max={100}
            onCommit={(val) => updateInbox({ autoMaxPctOfFund: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.inboxAuto.autoMaxPctEx', {
              pct: inbox.autoMaxPctOfFund,
              amount: formatNum(sampleAutoMax, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.inboxAuto.reservePct')}
          </span>
          <LiveNumberInput
            testId="admin-nation-inbox-reservePct"
            value={inbox.reservePct}
            min={0}
            max={100}
            onCommit={(val) => updateInbox({ reservePct: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.inboxAuto.reservePctEx', {
              pct: inbox.reservePct,
              amount: formatNum(sampleReserve, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.inboxAuto.deadlineSubsidy')}
          </span>
          <LiveNumberInput
            testId="admin-nation-inbox-deadline-subsidy"
            value={inbox.deadlineDaysByKind.subsidy}
            min={0}
            onCommit={(val) =>
              updateInbox({
                deadlineDaysByKind: {
                  ...inbox.deadlineDaysByKind,
                  subsidy: val,
                },
              })
            }
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.inboxAuto.deadlineEx', {
              days: formatNum(inbox.deadlineDaysByKind.subsidy, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.inboxAuto.deadlineCouncil')}
          </span>
          <LiveNumberInput
            testId="admin-nation-inbox-deadline-council_policy"
            value={inbox.deadlineDaysByKind.council_policy}
            min={0}
            onCommit={(val) =>
              updateInbox({
                deadlineDaysByKind: {
                  ...inbox.deadlineDaysByKind,
                  council_policy: val,
                },
              })
            }
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.inboxAuto.deadlineEx', {
              days: formatNum(inbox.deadlineDaysByKind.council_policy, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.inboxAuto.historySize')}
          </span>
          <LiveNumberInput
            testId="admin-nation-inbox-historySize"
            value={inbox.historySize}
            min={0}
            onCommit={(val) => updateInbox({ historySize: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.inboxAuto.historySizeEx', {
              n: formatNum(inbox.historySize, lang, 0),
            })}
          </span>
        </label>
      </div>
    </div>
  );
}

export function NationRiskBlock({ onFlash }: NationBlockProps) {
  const { t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const risks = cfg.inbox.riskByAction;

  const setRisk = (action: NationInboxActionKey, level: NationRiskLevel) => {
    commitConfig({
      ...cfg,
      inbox: {
        ...cfg.inbox,
        riskByAction: {
          ...cfg.inbox.riskByAction,
          [action]: level,
        },
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        inbox: {
          ...cfg.inbox,
          riskByAction: def.inbox.riskByAction,
        },
      },
      t('admin.nation.resetBtn')
    );
  };

  const levelBtnClass = (level: NationRiskLevel, active: boolean): string => {
    const base =
      'h-7 px-2 rounded border text-[11px] font-semibold transition-colors cursor-pointer shrink-0';
    if (!active) {
      return `${base} border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200`;
    }
    if (level === 'safe') {
      return `${base} border-emerald-400/70 bg-emerald-500/20 text-emerald-200`;
    }
    if (level === 'medium') {
      return `${base} border-amber-400/70 bg-amber-500/20 text-amber-200`;
    }
    return `${base} border-red-400/70 bg-red-500/20 text-red-200`;
  };

  return (
    <div data-testid="admin-nation-inbox-risk-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-nation-inbox-risk-rule"
          className="text-[11px] font-medium text-amber-300"
        >
          {t('admin.nation.inboxRisk.ruleLine')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-inboxRisk"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="w-full overflow-x-auto rounded border border-slate-800 bg-slate-950/60">
        <table className="w-full min-w-[540px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-2 px-2.5 font-semibold">
                {t('admin.nation.inboxRisk.colAction')}
              </th>
              <th className="py-2 px-2.5 font-semibold">
                {t('admin.nation.inboxRisk.colLevel')}
              </th>
              <th className="py-2 px-2.5 font-semibold">
                {t('admin.nation.inboxRisk.colExpiry')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {INBOX_ACTION_KEYS.map((action) => {
              const cur = risks[action] ?? 'medium';
              const expiryLabel =
                cur === 'danger'
                  ? t('admin.nation.inboxRisk.expiryNothing')
                  : t('admin.nation.inboxRisk.expiryCouncil');
              return (
                <tr key={action} className="text-xs">
                  <td className="py-2 px-2.5 text-slate-200 font-medium">
                    {t(`admin.nation.inboxRisk.action.${action}`)}
                  </td>
                  <td className="py-2 px-2.5">
                    <div className="flex items-center gap-1.5">
                      {RISK_LEVELS.map((lvl) => {
                        const active = cur === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            data-testid={`admin-nation-risk-${action}-${lvl}`}
                            aria-pressed={active}
                            onClick={() => setRisk(action, lvl)}
                            className={levelBtnClass(lvl, active)}
                          >
                            {t(`admin.nation.inboxRisk.${lvl}`)}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td
                    className={`py-2 px-2.5 text-[11px] ${
                      cur === 'danger' ? 'text-red-300' : 'text-emerald-300'
                    }`}
                  >
                    {expiryLabel}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function NationWithdrawBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const w = cfg.withdraw;

  const updateWithdraw = (
    patch: Partial<NationWithdrawConfig>,
    nextLedgerSize?: number
  ) => {
    commitConfig({
      ...cfg,
      withdraw: {
        ...cfg.withdraw,
        ...patch,
      },
      ledgerSize: nextLedgerSize !== undefined ? nextLedgerSize : cfg.ledgerSize,
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        withdraw: def.withdraw,
        ledgerSize: def.ledgerSize,
      },
      t('admin.nation.resetBtn')
    );
  };

  const sampleMonthly = Math.round((500000 * w.pctPerMonth) / 100);

  return (
    <div data-testid="admin-nation-withdraw-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid="admin-nation-withdraw-banner"
          className="text-[11px] font-medium text-amber-300"
        >
          {t('admin.nation.withdraw.bannerEx', {
            pct: w.pctPerMonth,
            monthly: formatNum(sampleMonthly, lang, 0),
            cap: formatNum(w.capPerMonth, lang, 0),
          })}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-withdraw"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.withdraw.pctPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-nation-withdraw-pctPerMonth"
            value={w.pctPerMonth}
            min={0}
            max={100}
            onCommit={(val) => updateWithdraw({ pctPerMonth: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.withdraw.pctPerMonthEx', {
              pct: w.pctPerMonth,
              monthly: formatNum(sampleMonthly, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.withdraw.capPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-nation-withdraw-capPerMonth"
            value={w.capPerMonth}
            min={0}
            onCommit={(val) => updateWithdraw({ capPerMonth: val })}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.withdraw.capPerMonthEx', {
              cap: formatNum(w.capPerMonth, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.withdraw.ledgerSize')}
          </span>
          <LiveNumberInput
            testId="admin-nation-withdraw-ledgerSize"
            value={cfg.ledgerSize}
            min={0}
            onCommit={(val) => updateWithdraw({}, val)}
          />
          <span className="text-[10px] text-amber-300 block leading-snug">
            {t('admin.nation.withdraw.ledgerSizeEx', {
              n: formatNum(cfg.ledgerSize, lang, 0),
            })}
          </span>
        </label>
      </div>
    </div>
  );
}

// ---------- NAT-10b ITEM 2: Chính sách & hội đồng ----------

export function NationPoliciesBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const pCfg = cfg.policies;

  const setPolicies = (
    nextList: NationPolicyDef[],
    opts?: {
      postureSlots?: number;
      domesticSlots?: number;
      autoOffensiveAvgPct?: number;
      nextDomainLikes?: Record<NationDomain, string[]>;
    }
  ) => {
    const nextPosture = opts?.postureSlots ?? pCfg.postureSlots ?? 2;
    const nextDomestic = opts?.domesticSlots ?? pCfg.domesticSlots ?? 2;
    const nextAvgPct =
      opts?.autoOffensiveAvgPct ?? pCfg.autoOffensiveAvgPct ?? 50;
    commitConfig({
      ...cfg,
      policies: {
        postureSlots: nextPosture,
        domesticSlots: nextDomestic,
        slots: nextPosture + nextDomestic,
        autoOffensiveAvgPct: nextAvgPct,
        list: nextList,
      },
      council: opts?.nextDomainLikes
        ? {
            ...cfg.council,
            domainLikes: opts.nextDomainLikes,
          }
        : cfg.council,
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        policies: def.policies,
      },
      t('admin.nation.resetBtn')
    );
  };

  const handleAddPolicy = () => {
    if (pCfg.list.length >= MAX_POLICIES) return;
    const existing = new Set(pCfg.list.map((p) => p.id));
    let n = pCfg.list.length + 1;
    let newId = `chinh_sach_${n}`;
    while (existing.has(newId)) {
      n += 1;
      newId = `chinh_sach_${n}`;
    }
    const nextPolicy: NationPolicyDef = {
      id: newId,
      nameVi: t('admin.nation.policies.newPolicyVi', { n }),
      nameEn: t('admin.nation.policies.newPolicyEn', { n }),
      group: 'domestic',
      conflictsWith: [],
      downsideVi: '',
      downsideEn: '',
      effects: [{ key: EFFECT_KEYS[0].key, value: 0 }],
    };
    setPolicies([...pCfg.list, nextPolicy]);
  };

  const handleDeletePolicy = (id: string) => {
    const nextList = pCfg.list
      .filter((p) => p.id !== id)
      .map((p) => ({
        ...p,
        conflictsWith: (p.conflictsWith ?? []).filter((cid) => cid !== id),
      }));
    const nextLikes = {} as Record<NationDomain, string[]>;
    for (const d of DOMAIN_ORDER) {
      nextLikes[d] = (cfg.council.domainLikes[d] ?? []).filter(
        (pid) => pid !== id
      );
    }
    setPolicies(nextList, { nextDomainLikes: nextLikes });
  };

  return (
    <div data-testid="admin-nation-policies-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.policies.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-policies"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.policies.postureSlots')}
          </span>
          <LiveNumberInput
            testId="admin-nation-policies-postureSlots"
            value={pCfg.postureSlots ?? 2}
            min={0}
            onCommit={(val) => setPolicies(pCfg.list, { postureSlots: val })}
          />
          <span
            data-testid="admin-nation-policies-postureSlots-ex"
            className="text-[10px] text-teal-300 block leading-snug"
          >
            {t('admin.nation.policies.postureSlotsEx', {
              slots: formatNum(pCfg.postureSlots ?? 2, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.policies.domesticSlots')}
          </span>
          <LiveNumberInput
            testId="admin-nation-policies-domesticSlots"
            value={pCfg.domesticSlots ?? 2}
            min={0}
            onCommit={(val) => setPolicies(pCfg.list, { domesticSlots: val })}
          />
          <span
            data-testid="admin-nation-policies-domesticSlots-ex"
            className="text-[10px] text-teal-300 block leading-snug"
          >
            {t('admin.nation.policies.domesticSlotsEx', {
              slots: formatNum(pCfg.domesticSlots ?? 2, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.policies.autoOffensiveAvgPct')}
          </span>
          <LiveNumberInput
            testId="admin-nation-policies-autoOffensiveAvgPct"
            value={pCfg.autoOffensiveAvgPct ?? 50}
            min={0}
            max={100}
            onCommit={(val) =>
              setPolicies(pCfg.list, { autoOffensiveAvgPct: val })
            }
          />
          <span
            data-testid="admin-nation-policies-autoOffensiveAvgPct-ex"
            className="text-[10px] text-teal-300 block leading-snug"
          >
            {t('admin.nation.policies.autoOffensiveAvgPctEx', {
              pct: formatNum(pCfg.autoOffensiveAvgPct ?? 50, lang, 0),
            })}
          </span>
        </label>
      </div>

      <div className="w-full overflow-x-auto rounded border border-slate-800 bg-slate-950/60">
        <table className="w-full min-w-[620px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-2 px-2.5 font-semibold w-[240px]">
                {t('admin.nation.policies.colName')}
              </th>
              <th className="py-2 px-2.5 font-semibold">
                {t('admin.nation.policies.colEffects')}
              </th>
              <th className="py-2 px-2.5 font-semibold w-[56px] text-right">
                {t('admin.nation.policies.colActions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {pCfg.list.map((policy) => (
              <tr
                key={policy.id}
                data-testid={`admin-nation-policy-row-${policy.id}`}
                className="align-top text-xs"
              >
                <td className="py-2.5 px-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono text-slate-400">
                      {policy.id}
                    </span>
                    <select
                      data-testid={`admin-nation-policy-group-${policy.id}`}
                      aria-label={`${policy.id} ${t('admin.nation.policies.groupLabel')}`}
                      value={policy.group ?? 'domestic'}
                      onChange={(e) => {
                        const nextGroup = e.target.value as PolicyGroup;
                        const nextList = pCfg.list.map((p) =>
                          p.id === policy.id ? { ...p, group: nextGroup } : p
                        );
                        setPolicies(nextList);
                      }}
                      className="h-6 px-1.5 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-200"
                    >
                      <option value="posture">
                        {t('admin.nation.policies.groupPosture')}
                      </option>
                      <option value="domestic">
                        {t('admin.nation.policies.groupDomestic')}
                      </option>
                    </select>
                  </div>
                  <div className="space-y-0.5">
                    <input
                      type="text"
                      data-testid={`admin-nation-policy-nameVi-${policy.id}`}
                      aria-label={`${policy.id} ${t('admin.nation.policies.nameViLabel')}`}
                      value={policy.nameVi}
                      onChange={(e) => {
                        const nextList = pCfg.list.map((p) =>
                          p.id === policy.id ? { ...p, nameVi: e.target.value } : p
                        );
                        setPolicies(nextList);
                      }}
                      className="w-full h-7 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    />
                    <AdminFieldHint
                      testId={`admin-hint-nation-policies-nameVi-${policy.id}`}
                      text={t('admin.hint.nation-policies.nameVi')}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <input
                      type="text"
                      data-testid={`admin-nation-policy-nameEn-${policy.id}`}
                      aria-label={`${policy.id} ${t('admin.nation.policies.nameEnLabel')}`}
                      value={policy.nameEn}
                      onChange={(e) => {
                        const nextList = pCfg.list.map((p) =>
                          p.id === policy.id ? { ...p, nameEn: e.target.value } : p
                        );
                        setPolicies(nextList);
                      }}
                      className="w-full h-7 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-300"
                    />
                    <AdminFieldHint
                      testId={`admin-hint-nation-policies-nameEn-${policy.id}`}
                      text={t('admin.hint.nation-policies.nameEn')}
                    />
                  </div>
                  <div className="space-y-0.5">
                    <input
                      type="text"
                      placeholder={t('admin.nation.policies.downsideViLabel')}
                      value={policy.downsideVi ?? ''}
                      onChange={(e) => {
                        const nextList = pCfg.list.map((p) =>
                          p.id === policy.id
                            ? { ...p, downsideVi: e.target.value }
                            : p
                        );
                        setPolicies(nextList);
                      }}
                      className="w-full h-7 px-2 rounded border border-slate-800 bg-slate-900/70 text-[11px] text-amber-200/90"
                    />
                    <input
                      type="text"
                      placeholder={t('admin.nation.policies.downsideEnLabel')}
                      value={policy.downsideEn ?? ''}
                      onChange={(e) => {
                        const nextList = pCfg.list.map((p) =>
                          p.id === policy.id
                            ? { ...p, downsideEn: e.target.value }
                            : p
                        );
                        setPolicies(nextList);
                      }}
                      className="w-full h-7 px-2 rounded border border-slate-800 bg-slate-900/70 text-[11px] text-amber-200/70"
                    />
                  </div>
                </td>
                <td className="py-2.5 px-2.5">
                  <EffectRowsEditor
                    idPrefix={`admin-nation-policy-eff-${policy.id}`}
                    rows={policy.effects}
                    emptyText={t('admin.nation.policies.emptyEffects')}
                    showLiveExample
                    onChange={(nextEffects) => {
                      const nextList = pCfg.list.map((p) =>
                        p.id === policy.id ? { ...p, effects: nextEffects } : p
                      );
                      setPolicies(nextList);
                    }}
                  />
                </td>
                <td className="py-2.5 px-2.5 text-right">
                  <button
                    type="button"
                    data-testid={`admin-nation-policy-del-${policy.id}`}
                    aria-label={`${t('admin.nation.policies.deletePolicyLabel')} ${policy.id}`}
                    onClick={() => handleDeletePolicy(policy.id)}
                    className="h-7 px-2 rounded border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pCfg.list.length < MAX_POLICIES && (
        <div>
          <button
            type="button"
            data-testid="admin-nation-policy-add"
            onClick={handleAddPolicy}
            className="h-8 px-3 rounded border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('admin.nation.policies.addPolicyBtn')}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function NationCouncilBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const c = cfg.council;
  const policies = cfg.policies.list;

  const updateCouncil = (patch: Partial<NationCouncilConfig>) => {
    commitConfig({
      ...cfg,
      council: {
        ...cfg.council,
        ...patch,
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        council: def.council,
      },
      t('admin.nation.resetBtn')
    );
  };

  const toggleDomainPolicy = (
    domain: NationDomain,
    policyId: string,
    checked: boolean
  ) => {
    const cur = c.domainLikes[domain] ?? [];
    const nextList = checked
      ? Array.from(new Set([...cur, policyId]))
      : cur.filter((id) => id !== policyId);
    updateCouncil({
      domainLikes: {
        ...c.domainLikes,
        [domain]: nextList,
      },
    });
  };

  return (
    <div data-testid="admin-nation-council-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.council.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-council"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.council.proposeEveryMonths')}
          </span>
          <LiveNumberInput
            testId="admin-nation-council-proposeEveryMonths"
            value={c.proposeEveryMonths}
            min={0}
            onCommit={(val) => updateCouncil({ proposeEveryMonths: val })}
          />
          <span className="text-[10px] text-teal-300 block leading-snug">
            {t('admin.nation.council.proposeEveryMonthsEx', {
              months: formatNum(c.proposeEveryMonths, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.council.voteDays')}
          </span>
          <LiveNumberInput
            testId="admin-nation-council-voteDays"
            value={c.voteDays}
            min={0}
            onCommit={(val) => updateCouncil({ voteDays: val })}
          />
          <span className="text-[10px] text-teal-300 block leading-snug">
            {t('admin.nation.council.voteDaysEx', {
              days: formatNum(c.voteDays, lang, 0),
            })}
          </span>
        </label>
      </div>

      <div className="space-y-1.5 min-w-0">
        <div>
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.nation.council.likesTitle')}
          </div>
          <AdminFieldHint
            testId="admin-hint-nation-council-domainLikes"
            text={t('admin.hint.nation-council.domainLikes')}
          />
        </div>
        <div className="w-full overflow-x-auto rounded border border-slate-800 bg-slate-950/60">
          <table className="w-full min-w-[520px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="py-2 px-2.5 font-semibold">
                  {t('admin.nation.council.domainCol')}
                </th>
                {policies.map((p) => (
                  <th key={p.id} className="py-2 px-2.5 font-semibold text-center">
                    {lang === 'en' ? p.nameEn : p.nameVi}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {DOMAIN_ORDER.map((domain) => {
                const likes = c.domainLikes[domain] ?? [];
                const color = DOMAIN_COLOR[domain];
                const label = DOMAIN_LABEL[domain][lang];
                return (
                  <tr key={domain} className="text-xs">
                    <td className="py-2 px-2.5 font-semibold whitespace-nowrap">
                      <span style={{ color }}>{label}</span>
                    </td>
                    {policies.map((p) => {
                      const checked = likes.includes(p.id);
                      const pName = lang === 'en' ? p.nameEn : p.nameVi;
                      return (
                        <td key={p.id} className="py-2 px-2.5 text-center">
                          <input
                            type="checkbox"
                            data-testid={`admin-nation-council-like-${domain}-${p.id}`}
                            aria-label={`${label} - ${pName}`}
                            checked={checked}
                            onChange={(e) =>
                              toggleDomainPolicy(domain, p.id, e.target.checked)
                            }
                            className="w-4 h-4 accent-teal-400 cursor-pointer"
                          />
                        </td>
                      );
                    })}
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

// ---------- NAT-10b ITEM 3: Phe địch ----------

export function NationEnemyBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const en = cfg.enemy;

  const [newNameInput, setNewNameInput] = useState('');
  const [voidDraft, setVoidDraft] = useState(en.voidNickname);
  const [termDraft, setTermDraft] = useState(en.termMonths);
  const [maxTermsDraft, setMaxTermsDraft] = useState(en.maxTerms);
  const [thresholdDraft, setThresholdDraft] = useState(en.approvalThreshold);
  const [calmDraft, setCalmDraft] = useState(en.weights.calm);
  const [warDraft, setWarDraft] = useState(en.weights.war);
  const [fundDraft, setFundDraft] = useState(en.weights.fund);
  const [fundHealthyDraft, setFundHealthyDraft] = useState(en.fundHealthyAmount);

  useEffect(() => {
    setVoidDraft(en.voidNickname);
    setTermDraft(en.termMonths);
    setMaxTermsDraft(en.maxTerms);
    setThresholdDraft(en.approvalThreshold);
    setCalmDraft(en.weights.calm);
    setWarDraft(en.weights.war);
    setFundDraft(en.weights.fund);
    setFundHealthyDraft(en.fundHealthyAmount);
  }, [
    en.voidNickname,
    en.termMonths,
    en.maxTerms,
    en.approvalThreshold,
    en.weights.calm,
    en.weights.war,
    en.weights.fund,
    en.fundHealthyAmount,
  ]);

  const weightsSum = calmDraft + warDraft + fundDraft;
  const isValidWeights = weightsSum === 100;

  const sampleScore = Math.round(
    (70 * calmDraft + 40 * warDraft + 80 * fundDraft) / 100
  );
  const samplePass = sampleScore >= thresholdDraft;

  const handleAddName = () => {
    const trimmed = newNameInput.trim();
    if (!trimmed) return;
    if (en.namePool.length >= MAX_ENEMY_NAMES) return;
    if (en.namePool.includes(trimmed)) {
      setNewNameInput('');
      return;
    }
    commitConfig({
      ...cfg,
      enemy: {
        ...cfg.enemy,
        namePool: [...en.namePool, trimmed],
      },
    });
    setNewNameInput('');
  };

  const handleRemoveName = (idx: number) => {
    if (en.namePool.length <= 1) return;
    const nextPool = en.namePool.filter((_, i) => i !== idx);
    commitConfig({
      ...cfg,
      enemy: {
        ...cfg.enemy,
        namePool: nextPool,
      },
    });
  };

  const handleSave = () => {
    if (!isValidWeights) return;
    commitConfig(
      {
        ...cfg,
        enemy: {
          ...cfg.enemy,
          voidNickname: voidDraft.trim() || DEFAULT_NATION_CONFIG.enemy.voidNickname,
          termMonths: termDraft,
          maxTerms: maxTermsDraft,
          approvalThreshold: thresholdDraft,
          weights: {
            calm: calmDraft,
            war: warDraft,
            fund: fundDraft,
          },
          fundHealthyAmount: fundHealthyDraft,
        },
      },
      t('admin.nation.enemy.savedFlash')
    );
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    setVoidDraft(def.enemy.voidNickname);
    setTermDraft(def.enemy.termMonths);
    setMaxTermsDraft(def.enemy.maxTerms);
    setThresholdDraft(def.enemy.approvalThreshold);
    setCalmDraft(def.enemy.weights.calm);
    setWarDraft(def.enemy.weights.war);
    setFundDraft(def.enemy.weights.fund);
    setFundHealthyDraft(def.enemy.fundHealthyAmount);
    commitConfig(
      {
        ...cfg,
        enemy: {
          ...def.enemy,
          doctrines: cfg.enemy.doctrines,
        },
      },
      t('admin.nation.resetBtn')
    );
  };

  return (
    <div data-testid="admin-nation-enemy-block" className="space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.enemyFaction.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-enemy"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      {/* Name pool */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div>
          <div className="text-xs font-semibold text-slate-200">
            {t('admin.nation.enemy.namePoolTitle', { count: en.namePool.length })}
          </div>
          <AdminFieldHint
            testId="admin-hint-nation-enemy-faction-namePool"
            text={t('admin.hint.nation-enemy-faction.namePool')}
          />
        </div>
        <div className="flex flex-wrap gap-1.5 min-w-0">
          {en.namePool.map((name, idx) => {
            const disableDel = en.namePool.length <= 1;
            return (
              <span
                key={`${name}-${idx}`}
                data-testid={`admin-nation-enemy-name-item-${idx}`}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
              >
                <span>{name}</span>
                <button
                  type="button"
                  data-testid={`admin-nation-enemy-name-del-${idx}`}
                  aria-label={`${t('admin.nation.enemy.removeNameLabel')} ${name}`}
                  disabled={disableDel}
                  onClick={() => handleRemoveName(idx)}
                  className={`p-0.5 rounded inline-flex items-center justify-center ${
                    disableDel
                      ? 'text-slate-600 cursor-not-allowed'
                      : 'text-red-300 hover:bg-red-500/20 cursor-pointer'
                  }`}
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              </span>
            );
          })}
        </div>
        {en.namePool.length <= 1 && (
          <div className="text-[11px] text-amber-300">
            {t('admin.nation.enemy.minOneNameNote')}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <input
            type="text"
            data-testid="admin-nation-enemy-name-input"
            value={newNameInput}
            placeholder={t('admin.nation.enemy.namePoolPlaceholder')}
            onChange={(e) => setNewNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddName();
              }
            }}
            className="flex-1 min-w-[180px] h-8 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          />
          <button
            type="button"
            data-testid="admin-nation-enemy-name-add"
            disabled={!newNameInput.trim() || en.namePool.length >= MAX_ENEMY_NAMES}
            onClick={handleAddName}
            className="h-8 px-3 rounded border border-rose-500/50 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-50 disabled:cursor-not-allowed text-rose-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('admin.nation.enemy.addNameBtn')}</span>
          </button>
        </div>
      </div>

      {/* Term & fund numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.enemy.voidNickname')}
          </span>
          <AdminFieldHint
            testId="admin-hint-nation-enemy-faction-voidNickname"
            text={t('admin.hint.nation-enemy-faction.voidNickname')}
          />
          <input
            type="text"
            data-testid="admin-nation-enemy-voidNickname"
            value={voidDraft}
            onChange={(e) => setVoidDraft(e.target.value)}
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          />
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.enemy.termMonths')}
          </span>
          <LiveNumberInput
            testId="admin-nation-enemy-termMonths"
            value={termDraft}
            min={0}
            onCommit={setTermDraft}
          />
          <span className="text-[10px] text-rose-300 block leading-snug">
            {t('admin.nation.enemy.termMonthsEx', {
              months: formatNum(termDraft, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.enemy.maxTerms')}
          </span>
          <LiveNumberInput
            testId="admin-nation-enemy-maxTerms"
            value={maxTermsDraft}
            min={0}
            onCommit={setMaxTermsDraft}
          />
          <span className="text-[10px] text-rose-300 block leading-snug">
            {t('admin.nation.enemy.maxTermsEx', {
              terms: formatNum(maxTermsDraft, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.enemy.approvalThreshold')}
          </span>
          <LiveNumberInput
            testId="admin-nation-enemy-approvalThreshold"
            value={thresholdDraft}
            min={0}
            max={100}
            onCommit={setThresholdDraft}
          />
          <span className="text-[10px] text-rose-300 block leading-snug">
            {t('admin.nation.enemy.approvalThresholdEx', {
              threshold: thresholdDraft,
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-300 block">
            {t('admin.nation.enemy.fundHealthyAmount')}
          </span>
          <LiveNumberInput
            testId="admin-nation-enemy-fundHealthyAmount"
            value={fundHealthyDraft}
            min={0}
            onCommit={setFundHealthyDraft}
          />
          <span className="text-[10px] text-rose-300 block leading-snug">
            {t('admin.nation.enemy.fundHealthyAmountEx', {
              amount: formatNum(fundHealthyDraft, lang, 0),
            })}
          </span>
        </label>
      </div>

      {/* Weights (must sum to 100) */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2.5 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.nation.enemy.weightsTitle')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
          <label className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.nation.enemy.weightCalm')}
            </span>
            <LiveNumberInput
              testId="admin-nation-enemy-weight-calm"
              value={calmDraft}
              min={0}
              max={100}
              onCommit={setCalmDraft}
            />
            <span className="text-[10px] text-rose-300 block leading-snug">
              {t('admin.nation.enemy.weightCalmEx', { pct: calmDraft })}
            </span>
          </label>

          <label className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.nation.enemy.weightWar')}
            </span>
            <LiveNumberInput
              testId="admin-nation-enemy-weight-war"
              value={warDraft}
              min={0}
              max={100}
              onCommit={setWarDraft}
            />
            <span className="text-[10px] text-rose-300 block leading-snug">
              {t('admin.nation.enemy.weightWarEx', { pct: warDraft })}
            </span>
          </label>

          <label className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 block min-w-0">
            <span className="text-[11px] font-medium text-slate-300 block">
              {t('admin.nation.enemy.weightFund')}
            </span>
            <LiveNumberInput
              testId="admin-nation-enemy-weight-fund"
              value={fundDraft}
              min={0}
              max={100}
              onCommit={setFundDraft}
            />
            <span className="text-[10px] text-rose-300 block leading-snug">
              {t('admin.nation.enemy.weightFundEx', { pct: fundDraft })}
            </span>
          </label>
        </div>

        <div
          data-testid="admin-nation-enemy-weights-live-ex"
          className="text-[11px] font-medium text-rose-300"
        >
          {t('admin.nation.enemy.weightsLiveEx', {
            calm: calmDraft,
            war: warDraft,
            fund: fundDraft,
            score: sampleScore,
            op: samplePass ? '≥' : '<',
            threshold: thresholdDraft,
            result: samplePass
              ? t('admin.nation.enemy.resultReelect')
              : t('admin.nation.enemy.resultReplace'),
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {!isValidWeights ? (
            <span
              data-testid="admin-nation-enemy-weights-error"
              className="text-xs font-medium text-red-400"
            >
              {t('admin.nation.enemy.weightsSumError', { sum: weightsSum })}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">
              {weightsSum}% / 100%
            </span>
          )}
          <button
            type="button"
            data-testid="admin-nation-enemy-save"
            disabled={!isValidWeights}
            onClick={handleSave}
            className={`min-h-[36px] px-3 rounded border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              isValidWeights
                ? 'border-rose-400/60 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 cursor-pointer'
                : 'border-slate-700 bg-slate-900 text-slate-500 cursor-not-allowed opacity-60'
            }`}
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('admin.nation.enemy.saveBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function NationEnemyDoctrinesBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const leaders = getRosterGroup('enemy_leader') as RosterEnemyLeader[];
  const policies = cfg.policies.list;

  const setLeaderDoctrine = (leaderId: string, rows: NationPolicyEffect[]) => {
    commitConfig({
      ...cfg,
      enemy: {
        ...cfg.enemy,
        doctrines: {
          ...cfg.enemy.doctrines,
          [leaderId]: rows,
        },
      },
    });
  };

  const setLeaderProfile = (
    leaderId: string,
    profile: EnemyLeaderPolicyProfile
  ) => {
    commitConfig({
      ...cfg,
      enemy: {
        ...cfg.enemy,
        policyProfiles: {
          ...(cfg.enemy.policyProfiles ?? {}),
          [leaderId]: profile,
        },
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        enemy: {
          ...cfg.enemy,
          doctrines: def.enemy.doctrines,
          policyProfiles: def.enemy.policyProfiles,
        },
      },
      t('admin.nation.resetBtn')
    );
  };

  return (
    <div
      data-testid="admin-nation-enemy-doctrines-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.enemyDoctrines.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-enemyDoctrines"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="w-full overflow-x-auto rounded border border-slate-800 bg-slate-950/60">
        <table className="w-full min-w-[580px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-2 px-2.5 font-semibold w-[220px]">
                {t('admin.nation.enemyDoctrines.colLeader')}
              </th>
              <th className="py-2 px-2.5 font-semibold">
                {t('admin.nation.enemyDoctrines.colEffects')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {leaders.map((leader) => {
              const rows =
                cfg.enemy.doctrines?.[leader.id] ??
                DEFAULT_NATION_CONFIG.enemy.doctrines[leader.id] ??
                [];
              return (
                <tr
                  key={leader.id}
                  data-testid={`admin-nation-doctrine-row-${leader.id}`}
                  className="align-top text-xs"
                >
                  <td className="py-2.5 px-2.5 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-500/40 shrink-0">
                        {leader.code}
                      </span>
                      <span className="font-semibold text-slate-100">
                        {leader.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-rose-300 font-medium">
                      {leader.doctrine}
                    </div>
                  </td>
                  <td className="py-2.5 px-2.5">
                    <EffectRowsEditor
                      idPrefix={`admin-nation-doctrine-eff-${leader.id}`}
                      rows={rows}
                      emptyText={t('admin.nation.enemyDoctrines.empty')}
                      onChange={(nextRows) =>
                        setLeaderDoctrine(leader.id, nextRows)
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <AdminSection
        id="nation-enemy-policy-profiles"
        title={t('admin.nation.enemyProfiles.title')}
        description={t('admin.nation.enemyProfiles.desc')}
        defaultOpen={false}
      >
        <div className="space-y-2.5">
          {leaders.map((leader) => {
            const prof =
              cfg.enemy.policyProfiles?.[leader.id] ??
              DEFAULT_NATION_CONFIG.enemy.policyProfiles?.[leader.id] ?? {
                specialty: [],
                never: [],
                specialtyMultPct: 125,
              };
            const multPct = prof.specialtyMultPct ?? 125;
            const toggleList = (
              field: 'specialty' | 'never',
              policyId: string
            ) => {
              const cur = prof[field];
              const exists = cur.includes(policyId);
              const nextField = exists
                ? cur.filter((id) => id !== policyId)
                : [...cur, policyId];
              const otherField = field === 'specialty' ? 'never' : 'specialty';
              const nextOther = exists
                ? prof[otherField]
                : prof[otherField].filter((id) => id !== policyId);
              setLeaderProfile(leader.id, {
                ...prof,
                [field]: nextField,
                [otherField]: nextOther,
              });
            };
            return (
              <div
                key={leader.id}
                data-testid={`admin-nation-enemy-profile-${leader.id}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-slate-100">
                    {leader.code} · {leader.name}
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-300">
                    <span>{t('admin.nation.enemyProfiles.multPct')}</span>
                    <div className="w-24">
                      <LiveNumberInput
                        testId={`admin-nation-enemy-profile-mult-${leader.id}`}
                        value={multPct}
                        min={0}
                        onCommit={(val) =>
                          setLeaderProfile(leader.id, {
                            ...prof,
                            specialtyMultPct: val,
                          })
                        }
                      />
                    </div>
                  </label>
                </div>
                <div className="text-[10px] text-teal-300">
                  {t('admin.nation.enemyProfiles.multPctEx', {
                    pct: formatNum(multPct, lang, 0),
                    mult: formatNum(multPct / 100, lang, 2),
                  })}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-slate-300">
                      {t('admin.nation.enemyProfiles.specialty')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {policies.map((pol) => {
                        const checked = prof.specialty.includes(pol.id);
                        return (
                          <button
                            key={pol.id}
                            type="button"
                            onClick={() => toggleList('specialty', pol.id)}
                            className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                              checked
                                ? 'border-teal-500/60 bg-teal-500/20 text-teal-200'
                                : 'border-slate-700 bg-slate-900 text-slate-400'
                            }`}
                          >
                            {lang === 'vi' ? pol.nameVi : pol.nameEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[11px] font-medium text-slate-300">
                      {t('admin.nation.enemyProfiles.never')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {policies.map((pol) => {
                        const checked = prof.never.includes(pol.id);
                        return (
                          <button
                            key={pol.id}
                            type="button"
                            onClick={() => toggleList('never', pol.id)}
                            className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                              checked
                                ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                                : 'border-slate-700 bg-slate-900 text-slate-400'
                            }`}
                          >
                            {lang === 'vi' ? pol.nameVi : pol.nameEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </AdminSection>
    </div>
  );
}

export function NationEnemyIntelBlock({ onFlash }: NationBlockProps) {
  const { t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const rows: NationIntelFeatureRow[] =
    cfg.intelFeatures ?? DEFAULT_INTEL_FEATURES.map((r) => ({ ...r }));

  const presentKeys = new Set<IntelFeatureKey>(rows.map((r) => r.key));
  const missingKeys = INTEL_FEATURE_KEYS.filter((k) => !presentKeys.has(k));

  const setRows = (nextRows: NationIntelFeatureRow[], flashMsg?: string) => {
    commitConfig(
      {
        ...cfg,
        intelFeatures: nextRows,
        intelDefaultsV2: true,
        intelBaseBuffRowsAdded: true,
      },
      flashMsg
    );
  };

  const updateRowLevel = (key: IntelFeatureKey, minLevel: 1 | 2 | 3) => {
    setRows(rows.map((r) => (r.key === key ? { ...r, minLevel } : r)));
  };

  const toggleRow = (key: IntelFeatureKey, enabled: boolean) => {
    setRows(rows.map((r) => (r.key === key ? { ...r, enabled } : r)));
  };

  const removeRow = (key: IntelFeatureKey) => {
    setRows(rows.filter((r) => r.key !== key));
  };

  const addFeature = (key: IntelFeatureKey) => {
    if (!key || presentKeys.has(key)) return;
    const defRow =
      DEFAULT_INTEL_FEATURES.find((d) => d.key === key) ?? {
        key,
        minLevel: 3 as const,
        enabled: true,
      };
    setRows([...rows, { key: defRow.key, minLevel: defRow.minLevel, enabled: true }]);
  };

  const resetDefaults = () => {
    setRows(
      DEFAULT_INTEL_FEATURES.map((r) => ({ ...r })),
      t('admin.nation.resetBtn')
    );
  };

  const summarizeLevel = (lv: 1 | 2 | 3) => {
    const names = rows
      .filter((r) => r.enabled && r.minLevel === lv)
      .map((r) => t(`admin.nation.enemyIntel.feature.${r.key}.short` as TranslationKey));
    return names.length > 0 ? names.join(', ') : t('admin.nation.enemyIntel.summaryNone');
  };

  return (
    <div
      data-testid="admin-nation-enemy-intel-block"
      className="space-y-3 min-w-0 w-full"
    >
      <div className="text-[11px] text-slate-400">
        {t('admin.nationSection.enemyIntel.desc')}
      </div>

      {rows.length === 0 ? (
        <div
          data-testid="admin-nation-intel-empty"
          className="p-2.5 rounded border border-slate-800 bg-slate-950/60 text-xs text-slate-400"
        >
          {t('admin.nation.enemyIntel.emptyRows')}
        </div>
      ) : (
        <div className="space-y-1.5 min-w-0">
          {rows.map((row) => {
            const nameText = t(
              `admin.nation.enemyIntel.feature.${row.key}.name` as TranslationKey
            );
            const hintText = t(
              `admin.nation.enemyIntel.feature.${row.key}.hint` as TranslationKey
            );
            const exampleText = row.enabled
              ? t(
                  `admin.nation.enemyIntel.feature.${row.key}.ex` as TranslationKey,
                  { level: row.minLevel }
                )
              : t('admin.nation.enemyIntel.rowDisabledEx');

            return (
              <div
                key={row.key}
                data-testid={`admin-nation-intel-row-${row.key}`}
                className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-xs font-semibold text-slate-100 break-words">
                    {nameText}
                  </div>
                  <AdminFieldHint
                    testId={`admin-hint-nation-enemy-intel-${row.key}`}
                    text={hintText}
                  />
                  <p
                    data-testid={`admin-nation-intel-ex-${row.key}`}
                    className="text-[11px] text-emerald-300 leading-snug break-words"
                  >
                    {exampleText}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    data-testid={`admin-nation-intel-level-${row.key}`}
                    aria-label={nameText}
                    value={row.minLevel}
                    onChange={(e) =>
                      updateRowLevel(
                        row.key,
                        Number(e.target.value) as 1 | 2 | 3
                      )
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                  >
                    {([1, 2, 3] as const).map((lv) => (
                      <option key={lv} value={lv}>
                        {t('admin.nation.enemyIntel.levelLabel', { level: lv })}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-200 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      data-testid={`admin-nation-intel-toggle-${row.key}`}
                      checked={row.enabled}
                      onChange={(e) => toggleRow(row.key, e.target.checked)}
                      className="w-4 h-4 accent-indigo-400 cursor-pointer"
                    />
                    <span>{t('admin.nation.enemyIntel.enableLabel')}</span>
                  </label>

                  <button
                    type="button"
                    data-testid={`admin-nation-intel-remove-${row.key}`}
                    onClick={() => removeRow(row.key)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-700/50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>{t('admin.nation.enemyIntel.removeBtn')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <select
          data-testid="admin-nation-intel-add"
          aria-label={t('admin.nation.enemyIntel.addPlaceholder')}
          value=""
          disabled={missingKeys.length === 0}
          onChange={(e) => {
            const val = e.target.value as IntelFeatureKey | '';
            if (val) addFeature(val);
          }}
          className="bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-50 max-w-full"
        >
          <option value="">
            {t('admin.nation.enemyIntel.addPlaceholder')}
          </option>
          {missingKeys.map((k) => (
            <option key={k} value={k}>
              {t(`admin.nation.enemyIntel.feature.${k}.name` as TranslationKey)}
            </option>
          ))}
        </select>

        <button
          type="button"
          data-testid="admin-nation-intel-reset"
          onClick={resetDefaults}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.nation.enemyIntel.resetBtn')}</span>
        </button>
      </div>

      <p
        data-testid="admin-nation-intel-summary"
        className="text-[11px] text-amber-300/95 bg-slate-950/70 border border-slate-800 rounded p-2 leading-snug break-words"
      >
        {t('admin.nation.enemyIntel.summaryLine', {
          lv1: summarizeLevel(1),
          lv2: summarizeLevel(2),
          lv3: summarizeLevel(3),
        })}
      </p>
    </div>
  );
}

const BATTLE_FUND_KINDS: readonly BattleKind[] = [
  'assault',
  'defend',
  'patrol',
  'mission',
  'event',
];

const SAMPLE_BATTLE_CR = 5520;
const SAMPLE_BATTLE_WP = 144;

function calcSampleSplit(total: number, pct: number, taxPct: number) {
  const paid = Math.round(total * (pct / 100));
  const tax = Math.round(paid * (taxPct / 100));
  return { base: paid - tax, tax };
}

export function NationBattleFundBlock({
  onFlash,
  onOpenBattleSize,
}: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const sectionsCtx = useAdminSections();
  const bf = cfg.battleFund;

  const updateBf = (patch: Partial<NationBattleFundConfig>) => {
    commitConfig({
      ...cfg,
      battleFund: {
        ...bf,
        ...patch,
      },
    });
  };

  const updateKindShare = (
    kind: BattleKind,
    field: 'crMin' | 'crMax' | 'wpMin' | 'wpMax',
    val: number
  ) => {
    const cur = bf.shareByKind[kind];
    updateBf({
      shareByKind: {
        ...bf.shareByKind,
        [kind]: {
          ...cur,
          [field]: val,
        },
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        battleFund: def.battleFund,
      },
      t('admin.nation.resetBtn')
    );
  };

  const taxSampleCr = calcSampleSplit(SAMPLE_BATTLE_CR, 100, bf.taxCrPct);
  const taxSampleWp = calcSampleSplit(SAMPLE_BATTLE_WP, 100, bf.taxWpPct);

  return (
    <div
      data-testid="admin-nation-battle-fund-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nation.battleFund.fixedHint')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-battle-fund"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      {/* 5 battle kinds x 4 share percentage inputs (scrolls inside box at 360px) */}
      <AdminFieldHint
        testId="admin-hint-nation-battle-fund-shareByKind"
        text={t('admin.hint.nation-battle-fund.shareByKind')}
      />
      <div className="overflow-x-auto min-w-0 rounded border border-slate-800 bg-slate-950/60">
        <table className="w-full min-w-[480px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.battleFund.kindCol')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.battleFund.crMinCol')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.battleFund.crMaxCol')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.battleFund.wpMinCol')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.battleFund.wpMaxCol')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {BATTLE_FUND_KINDS.map((kind) => {
              const row = bf.shareByKind[kind];
              const kindLabel = t(`admin.nation.battleFund.kind.${kind}`);
              return (
                <tr key={kind} data-testid={`admin-nation-bf-row-${kind}`}>
                  <td className="py-1.5 px-2 text-xs font-medium text-slate-200 whitespace-nowrap">
                    {kindLabel}
                  </td>
                  <td className="py-1.5 px-2 w-24">
                    <LiveNumberInput
                      testId={`admin-nation-bf-${kind}-crMin`}
                      ariaLabel={`${kindLabel} CR min`}
                      value={row.crMin}
                      min={0}
                      max={100}
                      onCommit={(v) => updateKindShare(kind, 'crMin', v)}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-24">
                    <LiveNumberInput
                      testId={`admin-nation-bf-${kind}-crMax`}
                      ariaLabel={`${kindLabel} CR max`}
                      value={row.crMax}
                      min={0}
                      max={100}
                      onCommit={(v) => updateKindShare(kind, 'crMax', v)}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-24">
                    <LiveNumberInput
                      testId={`admin-nation-bf-${kind}-wpMin`}
                      ariaLabel={`${kindLabel} WP min`}
                      value={row.wpMin}
                      min={0}
                      max={100}
                      onCommit={(v) => updateKindShare(kind, 'wpMin', v)}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-24">
                    <LiveNumberInput
                      testId={`admin-nation-bf-${kind}-wpMax`}
                      ariaLabel={`${kindLabel} WP max`}
                      value={row.wpMax}
                      min={0}
                      max={100}
                      onCommit={(v) => updateKindShare(kind, 'wpMax', v)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Live example computed from current fields for fixed 5.520 CR + 144 WP sample */}
      <div
        data-testid="admin-nation-bf-live-example"
        className="rounded border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1 text-[11px] font-mono-nums text-emerald-100 min-w-0"
      >
        <div className="font-semibold text-emerald-200">
          {t('admin.nation.battleFund.sampleHeader')}
        </div>
        {BATTLE_FUND_KINDS.map((kind) => {
          const row = bf.shareByKind[kind];
          const kindLabel = t(`admin.nation.battleFund.kind.${kind}`);
          const crMinRes = calcSampleSplit(
            SAMPLE_BATTLE_CR,
            row.crMin,
            bf.taxCrPct
          );
          const crMaxRes = calcSampleSplit(
            SAMPLE_BATTLE_CR,
            row.crMax,
            bf.taxCrPct
          );
          const wpMinRes = calcSampleSplit(
            SAMPLE_BATTLE_WP,
            row.wpMin,
            bf.taxWpPct
          );
          const wpMaxRes = calcSampleSplit(
            SAMPLE_BATTLE_WP,
            row.wpMax,
            bf.taxWpPct
          );
          const isFixed =
            row.crMin === row.crMax &&
            row.wpMin === row.wpMax &&
            row.crMin === row.wpMin;
          return (
            <div
              key={kind}
              data-testid={`admin-nation-bf-live-row-${kind}`}
              className="break-words"
            >
              {isFixed
                ? t('admin.nation.battleFund.sampleFixed', {
                    kind: kindLabel,
                    min: row.crMin,
                    max: row.crMax,
                    baseCr: formatNum(crMinRes.base, lang, 0),
                    baseWp: formatNum(wpMinRes.base, lang, 0),
                    taxCr: formatNum(crMinRes.tax, lang, 0),
                    taxWp: formatNum(wpMinRes.tax, lang, 0),
                  })
                : t('admin.nation.battleFund.sampleRange', {
                    kind: kindLabel,
                    crMin: row.crMin,
                    crMax: row.crMax,
                    baseCrMin: formatNum(crMinRes.base, lang, 0),
                    baseCrMax: formatNum(crMaxRes.base, lang, 0),
                    wpMin: row.wpMin,
                    wpMax: row.wpMax,
                    baseWpMin: formatNum(wpMinRes.base, lang, 0),
                    baseWpMax: formatNum(wpMaxRes.base, lang, 0),
                  })}
            </div>
          );
        })}
      </div>

      {/* Tax CR & Tax WP */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.nation.battleFund.taxCrPct')}
            </label>
            <AdminFieldHint
              testId="admin-hint-nation-battle-fund-taxCrPct"
              text={t('admin.hint.nation-battle-fund.taxCrPct')}
            />
            <LiveNumberInput
              testId="admin-nation-bf-taxCrPct"
              value={bf.taxCrPct}
              min={0}
              max={100}
              onCommit={(v) => updateBf({ taxCrPct: v })}
            />
          </div>
          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.nation.battleFund.taxWpPct')}
            </label>
            <AdminFieldHint
              testId="admin-hint-nation-battle-fund-taxWpPct"
              text={t('admin.hint.nation-battle-fund.taxWpPct')}
            />
            <LiveNumberInput
              testId="admin-nation-bf-taxWpPct"
              value={bf.taxWpPct}
              min={0}
              max={100}
              onCommit={(v) => updateBf({ taxWpPct: v })}
            />
          </div>
        </div>
        <p
          data-testid="admin-nation-bf-tax-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {t('admin.nation.battleFund.taxEx', {
            taxCr: formatNum(taxSampleCr.tax, lang, 0),
            taxWp: formatNum(taxSampleWp.tax, lang, 0),
            baseCr: formatNum(taxSampleCr.base, lang, 0),
            baseWp: formatNum(taxSampleWp.base, lang, 0),
          })}
        </p>
      </div>

      {/* Monthly base caps (0 = unlimited, max 999999999) */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.nation.battleFund.capCrPerBaseMonth')}
            </label>
            <AdminFieldHint
              testId="admin-hint-nation-battle-fund-capCrPerBaseMonth"
              text={t('admin.hint.nation-battle-fund.capCrPerBaseMonth')}
            />
            <LiveNumberInput
              testId="admin-nation-bf-capCrPerBaseMonth"
              value={bf.capCrPerBaseMonth}
              min={0}
              max={MAX_ADMIN_COUNT}
              onCommit={(v) => updateBf({ capCrPerBaseMonth: v })}
            />
            <div className="text-[10px] text-slate-400">
              {t('admin.nation.battleFund.capHint')}
            </div>
          </div>
          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.nation.battleFund.capWpPerBaseMonth')}
            </label>
            <AdminFieldHint
              testId="admin-hint-nation-battle-fund-capWpPerBaseMonth"
              text={t('admin.hint.nation-battle-fund.capWpPerBaseMonth')}
            />
            <LiveNumberInput
              testId="admin-nation-bf-capWpPerBaseMonth"
              value={bf.capWpPerBaseMonth}
              min={0}
              max={MAX_ADMIN_COUNT}
              onCommit={(v) => updateBf({ capWpPerBaseMonth: v })}
            />
            <div className="text-[10px] text-slate-400">
              {t('admin.nation.battleFund.capHint')}
            </div>
          </div>
        </div>
        <p
          data-testid="admin-nation-bf-cap-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {t('admin.nation.battleFund.capEx', {
            crLimit:
              bf.capCrPerBaseMonth === 0
                ? t('admin.nation.battleFund.capUnlimited')
                : formatNum(bf.capCrPerBaseMonth, lang, 0),
            wpLimit:
              bf.capWpPerBaseMonth === 0
                ? t('admin.nation.battleFund.capUnlimited')
                : formatNum(bf.capWpPerBaseMonth, lang, 0),
          })}
        </p>
      </div>

      {/* Monthly base WP multiplier (0 = off) */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
        <label className="block text-[11px] font-medium text-slate-300">
          {t('admin.nation.battleFund.baseWpMonthlyMult')}
        </label>
        <AdminFieldHint
          testId="admin-hint-nation-battle-fund-baseWpMonthlyMult"
          text={t('admin.hint.nation-battle-fund.baseWpMonthlyMult')}
        />
        <div className="max-w-[220px]">
          <LiveNumberInput
            testId="admin-nation-bf-baseWpMonthlyMult"
            value={bf.baseWpMonthlyMult ?? 10}
            min={0}
            max={MAX_ADMIN_COUNT}
            integer={false}
            onCommit={(v) => updateBf({ baseWpMonthlyMult: v })}
          />
        </div>
        <div className="text-[10px] text-slate-400">
          {t('admin.nation.battleFund.baseWpHint')}
        </div>
        <p
          data-testid="admin-nation-bf-basewp-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {(() => {
            const mult = bf.baseWpMonthlyMult ?? 10;
            const totalWp = Math.round(12 * mult);
            const taxWp = Math.round((totalWp * bf.taxWpPct) / 100);
            const baseWp = Math.max(0, totalWp - taxWp);
            return t('admin.nation.battleFund.baseWpEx', {
              mult: formatNum(mult, lang, 2),
              totalWp: formatNum(totalWp, lang, 0),
              baseWp: formatNum(baseWp, lang, 0),
              taxWp: formatNum(taxWp, lang, 0),
            });
          })()}
        </p>
      </div>

      {/* Grey note linking to Quy mô trận */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800/80 bg-slate-950/40 px-2.5 py-2 min-w-0">
        <span
          data-testid="admin-nation-bf-soft-cap-note"
          className="text-[11px] text-slate-400 break-words min-w-0"
        >
          {t('admin.nation.battleFund.softCapNote')}
        </span>
        <button
          type="button"
          data-testid="admin-nation-bf-goto-battle-size"
          onClick={() => {
            onOpenBattleSize?.();
            sectionsCtx?.focusSection('battle-size');
          }}
          className="h-7 px-2.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-200 cursor-pointer shrink-0 whitespace-nowrap"
        >
          {t('admin.nation.battleFund.gotoBattleSizeBtn')}
        </button>
      </div>
    </div>
  );
}

function formatRatioDisplay(ratio: number): string {
  const safe = typeof ratio === 'number' && Number.isFinite(ratio) ? Math.max(0, ratio) : 1;
  if (Number.isInteger(safe)) return safe.toFixed(1);
  return String(Number(safe.toFixed(4)));
}

export function NationWpExchangeBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, baseLifeCfg, commitConfig } =
    useNationConfigEditor(onFlash);
  const pilot = useGameStore((s) => s.pilot);
  const wpEx = cfg.wpExchange;

  const updateWpEx = (patch: Partial<NationWpExchangeConfig>) => {
    commitConfig({
      ...cfg,
      wpExchange: {
        ...wpEx,
        ...patch,
      },
    });
  };

  const updateQuota = (
    rowKey: 'normal' | 'capital',
    field: 'base' | 'perLevel' | 'perTier',
    val: number
  ) => {
    updateWpEx({
      [rowKey]: {
        ...wpEx[rowKey],
        [field]: val,
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        wpExchange: def.wpExchange,
      },
      t('admin.nation.resetBtn')
    );
  };

  const normWp =
    wpEx.normal.base + 2 * wpEx.normal.perLevel + 1 * wpEx.normal.perTier;
  const normCr = normWp * wpEx.rateCrPerWp;
  const capWp =
    wpEx.capital.base + 3 * wpEx.capital.perLevel + 5 * wpEx.capital.perTier;
  const capCr = capWp * wpEx.rateCrPerWp;

  const rawCapStatus = getWpExchangeStatus(pilot, {
    baseLife: baseLifeCfg,
    nation: {
      ...cfg,
      wpExchange: {
        ...wpEx,
        totalCapRatio: 1,
      },
    },
  });
  const scaledCapStatus = getWpExchangeStatus(pilot, {
    baseLife: baseLifeCfg,
    nation: cfg,
  });

  return (
    <div
      data-testid="admin-nation-wp-exchange-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.wpExchange.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-wp-exchange"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      {/* Exchange rate */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
        <label className="block text-[11px] font-medium text-slate-300">
          {t('admin.nation.wpExchange.rateCrPerWp')}
        </label>
        <AdminFieldHint
          testId="admin-hint-nation-wp-exchange-rateCrPerWp"
          text={t('admin.hint.nation-wp-exchange.rateCrPerWp')}
        />
        <div className="max-w-[220px]">
          <LiveNumberInput
            testId="admin-nation-wpex-rateCrPerWp"
            value={wpEx.rateCrPerWp}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => updateWpEx({ rateCrPerWp: v })}
          />
        </div>
        <p
          data-testid="admin-nation-wpex-rate-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {t('admin.nation.wpExchange.rateEx', {
            cr: formatNum(100 * wpEx.rateCrPerWp, lang, 0),
          })}
        </p>
      </div>

      {/* Normal & Capital quota table (scrolls inside box at 360px) */}
      <AdminFieldHint
        testId="admin-hint-nation-wp-exchange-quotaTable"
        text={t('admin.hint.nation-wp-exchange.quotaTable')}
      />
      <div className="overflow-x-auto min-w-0 rounded border border-slate-800 bg-slate-950/60">
        <table className="w-full min-w-[440px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] text-slate-400">
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.wpExchange.baseTypeCol')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.wpExchange.baseCol')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.wpExchange.perLevelCol')}
              </th>
              <th className="py-1.5 px-2 font-medium">
                {t('admin.nation.wpExchange.perTierCol')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {(['normal', 'capital'] as const).map((rowKey) => {
              const row = wpEx[rowKey];
              const rowLabel =
                rowKey === 'normal'
                  ? t('admin.nation.wpExchange.rowNormal')
                  : t('admin.nation.wpExchange.rowCapital');
              return (
                <tr key={rowKey} data-testid={`admin-nation-wpex-row-${rowKey}`}>
                  <td className="py-1.5 px-2 text-xs font-medium text-slate-200 whitespace-nowrap">
                    {rowLabel}
                  </td>
                  <td className="py-1.5 px-2 w-28">
                    <LiveNumberInput
                      testId={`admin-nation-wpex-${rowKey}-base`}
                      ariaLabel={`${rowLabel} base`}
                      value={row.base}
                      min={0}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) => updateQuota(rowKey, 'base', v)}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-28">
                    <LiveNumberInput
                      testId={`admin-nation-wpex-${rowKey}-perLevel`}
                      ariaLabel={`${rowLabel} per level`}
                      value={row.perLevel}
                      min={0}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) => updateQuota(rowKey, 'perLevel', v)}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-28">
                    <LiveNumberInput
                      testId={`admin-nation-wpex-${rowKey}-perTier`}
                      ariaLabel={`${rowLabel} per tier`}
                      value={row.perTier}
                      min={0}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) => updateQuota(rowKey, 'perTier', v)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Live formula examples for normal & capital */}
      <div className="rounded border border-emerald-500/30 bg-emerald-500/10 p-2.5 space-y-1 text-[11px] font-mono-nums text-emerald-100 min-w-0">
        <p data-testid="admin-nation-wpex-normal-ex" className="break-words">
          {t('admin.nation.wpExchange.normalEx', {
            base: formatNum(wpEx.normal.base, lang, 0),
            perLevel: formatNum(wpEx.normal.perLevel, lang, 0),
            perTier: formatNum(wpEx.normal.perTier, lang, 0),
            wp: formatNum(normWp, lang, 0),
            cr: formatNum(normCr, lang, 0),
          })}
        </p>
        <p data-testid="admin-nation-wpex-capital-ex" className="break-words">
          {t('admin.nation.wpExchange.capitalEx', {
            base: formatNum(wpEx.capital.base, lang, 0),
            perLevel: formatNum(wpEx.capital.perLevel, lang, 0),
            perTier: formatNum(wpEx.capital.perTier, lang, 0),
            wp: formatNum(capWp, lang, 0),
            cr: formatNum(capCr, lang, 0),
          })}
        </p>
      </div>

      {/* Total cap ratio (decimals allowed, default 1.0, no maximum) */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
        <label className="block text-[11px] font-medium text-slate-300">
          {t('admin.nation.wpExchange.totalCapRatio')}
        </label>
        <AdminFieldHint
          testId="admin-hint-nation-wp-exchange-totalCapRatio"
          text={t('admin.hint.nation-wp-exchange.totalCapRatio')}
        />
        <div className="max-w-[220px]">
          <LiveNumberInput
            testId="admin-nation-wpex-totalCapRatio"
            value={wpEx.totalCapRatio}
            min={0}
            max={MAX_ADMIN_COUNT}
            step={0.1}
            integer={false}
            onCommit={(v) => updateWpEx({ totalCapRatio: v })}
          />
        </div>
        <p
          data-testid="admin-nation-wpex-ratio-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {t('admin.nation.wpExchange.totalCapRatioEx', {
            rawCap: formatNum(rawCapStatus.cap, lang, 0),
            ratio: formatRatioDisplay(wpEx.totalCapRatio),
            scaledCap: formatNum(scaledCapStatus.cap, lang, 0),
          })}
        </p>
      </div>

      {/* autoCoverDeficit switch */}
      <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2.5 cursor-pointer min-w-0">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-100 leading-snug">
            {t('admin.nation.wpExchange.autoCoverDeficit')}
          </div>
          <div className="text-[11px] text-slate-400 leading-snug">
            {t('admin.nation.wpExchange.autoCoverHint')}
          </div>
        </div>
        <input
          type="checkbox"
          data-testid="admin-nation-wpex-autoCoverDeficit"
          checked={Boolean(wpEx.autoCoverDeficit)}
          onChange={(e) => updateWpEx({ autoCoverDeficit: e.target.checked })}
          className="mt-0.5 w-4 h-4 accent-emerald-400 cursor-pointer shrink-0"
        />
      </label>
    </div>
  );
}

export function NationBaseAidBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, commitConfig } = useNationConfigEditor(onFlash);
  const baseAid = cfg.baseAid ??
    DEFAULT_NATION_CONFIG.baseAid ?? { maxPctOfFund: 30 };

  const updateBaseAid = (patch: Partial<NonNullable<NationConfig['baseAid']>>) => {
    commitConfig({
      ...cfg,
      baseAid: {
        ...baseAid,
        ...patch,
      },
    });
  };

  const resetSection = () => {
    const def = cloneNationConfig(DEFAULT_NATION_CONFIG);
    commitConfig(
      {
        ...cfg,
        baseAid: def.baseAid ?? { maxPctOfFund: 30 },
      },
      t('admin.nation.resetBtn')
    );
  };

  const sampleMaxCr = Math.floor((200_000 * baseAid.maxPctOfFund) / 100);
  const sampleMaxWp = Math.floor((1_000 * baseAid.maxPctOfFund) / 100);

  return (
    <div
      data-testid="admin-nation-base-aid-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.baseAid.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-base-aid"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
        <label className="block text-[11px] font-medium text-slate-300">
          {t('admin.nation.baseAid.maxPctOfFund')}
        </label>
        <AdminFieldHint
          testId="admin-hint-nation-base-aid-maxPctOfFund"
          text={t('admin.hint.nation-base-aid.maxPctOfFund')}
        />
        <div className="max-w-[220px]">
          <LiveNumberInput
            testId="admin-nation-baseaid-maxPctOfFund"
            value={baseAid.maxPctOfFund}
            min={0}
            max={100}
            onCommit={(v) => updateBaseAid({ maxPctOfFund: v })}
          />
        </div>
        <p
          data-testid="admin-nation-baseaid-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {t('admin.nation.baseAid.maxPctEx', {
            maxCr: formatNum(sampleMaxCr, lang, 0),
            maxWp: formatNum(sampleMaxWp, lang, 0),
          })}
        </p>
      </div>
    </div>
  );
}

const DEFAULT_TIER_NAMES_VI = [
  'Tiền đồn',
  'Trạm',
  'Căn cứ',
  'Pháo đài',
  'Thủ đô',
] as const;
const DEFAULT_TIER_NAMES_EN = [
  'Outpost',
  'Station',
  'Base',
  'Fortress',
  'Capital',
] as const;

export function NationInitBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, baseLifeCfg, commitConfig } =
    useNationConfigEditor(onFlash);
  const initCfg: NationInitConfig = sanitizeNationInitConfig(cfg.init);

  const updateInit = (patch: Partial<NationInitConfig>) => {
    commitConfig({
      ...cfg,
      init: sanitizeNationInitConfig({
        ...initCfg,
        ...patch,
      }),
    });
  };

  const updateCentralBudget = (patch: Partial<NationCentralBudgetConfig>) => {
    updateInit({
      centralBudget: {
        ...initCfg.centralBudget,
        ...patch,
      },
    });
  };

  const updateTierSeed = (idx: number, val: number) => {
    const nextSeeds: [number, number, number, number, number] = [
      ...initCfg.baseSeedCrByTier,
    ];
    nextSeeds[idx] = Math.max(0, Math.min(MAX_ADMIN_COUNT, Math.floor(val)));
    updateInit({ baseSeedCrByTier: nextSeeds });
  };

  const resetSection = () => {
    commitConfig(
      {
        ...cfg,
        init: cloneNationInitConfig(DEFAULT_NATION_INIT_CONFIG),
      },
      t('admin.nation.resetBtn')
    );
  };

  const getTierName = (idx: number): string => {
    const row = baseLifeCfg.tiers[idx];
    if (lang === 'en') {
      return row?.nameEn || DEFAULT_TIER_NAMES_EN[idx];
    }
    return row?.nameVi || DEFAULT_TIER_NAMES_VI[idx];
  };

  const tier1Name = getTierName(0);
  const inputCls =
    'w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100';

  return (
    <div
      data-testid="admin-nation-init-block"
      className="space-y-3 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.init.desc')}
        </span>
        <ResetSectionButton
          testId="admin-nation-reset-init"
          label={t('admin.nation.resetBtn')}
          onClick={resetSection}
        />
      </div>

      {/* Master enabled switch */}
      <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2.5 cursor-pointer min-w-0">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-100 leading-snug">
            {t('admin.nation.init.enabled')}
          </div>
          <div className="text-[11px] text-slate-400 leading-snug">
            {t('admin.nation.init.enabledHint')}
          </div>
        </div>
        <input
          type="checkbox"
          data-testid="admin-nation-init-enabled"
          checked={initCfg.enabled}
          onChange={(e) => updateInit({ enabled: e.target.checked })}
          className="mt-0.5 w-4 h-4 accent-emerald-400 cursor-pointer shrink-0"
        />
      </label>

      {/* Nation starting CR & WP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
          <label className="block text-[11px] font-medium text-slate-300">
            {t('admin.nation.init.nationCr')}
          </label>
          <AdminFieldHint
            testId="admin-hint-nation-init-nationCr"
            text={t('admin.hint.nation-init.nationCr')}
          />
          <NumberTextInput
            data-testid="admin-nation-init-nationCr"
            value={initCfg.nationCr}
            max={MAX_ADMIN_COUNT}
            onChange={(v) => updateInit({ nationCr: v ?? 0 })}
            className={inputCls}
          />
          <p
            data-testid="admin-nation-init-nationCr-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {t('admin.nation.init.nationCrEx', {
              cr: formatNum(initCfg.nationCr, lang, 0),
            })}
          </p>
        </div>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
          <label className="block text-[11px] font-medium text-slate-300">
            {t('admin.nation.init.nationWp')}
          </label>
          <AdminFieldHint
            testId="admin-hint-nation-init-nationWp"
            text={t('admin.hint.nation-init.nationWp')}
          />
          <NumberTextInput
            data-testid="admin-nation-init-nationWp"
            value={initCfg.nationWp}
            max={MAX_ADMIN_COUNT}
            onChange={(v) => updateInit({ nationWp: v ?? 0 })}
            className={inputCls}
          />
          <p
            data-testid="admin-nation-init-nationWp-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {t('admin.nation.init.nationWpEx', {
              wp: formatNum(initCfg.nationWp, lang, 0),
            })}
          </p>
        </div>
      </div>

      {/* 5 base tier seed CR inputs */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-[11px] font-medium text-slate-300">
          {t('admin.nation.init.baseSeedTitle')}
        </div>
        <AdminFieldHint
          testId="admin-hint-nation-init-baseSeed"
          text={t('admin.hint.nation-init.baseSeed')}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
          {[0, 1, 2, 3, 4].map((idx) => {
            const tierName = getTierName(idx);
            const seedVal = initCfg.baseSeedCrByTier[idx] ?? 0;
            return (
              <div
                key={idx}
                className="p-2 rounded border border-slate-800/80 bg-slate-900/50 space-y-1 min-w-0"
              >
                <label className="block text-[11px] font-medium text-slate-200">
                  {t('admin.nation.init.tierLabel', {
                    tier: idx + 1,
                    name: tierName,
                  })}
                </label>
                <NumberTextInput
                  data-testid={`admin-nation-init-tier-${idx + 1}`}
                  value={seedVal}
                  max={MAX_ADMIN_COUNT}
                  onChange={(v) => updateTierSeed(idx, v ?? 0)}
                  className={inputCls}
                />
                <p
                  data-testid={`admin-nation-init-tier-${idx + 1}-ex`}
                  className="text-[11px] font-mono-nums text-emerald-300 break-words"
                >
                  {t('admin.nation.init.tierSeedEx', {
                    name: tierName,
                    cr: formatNum(seedVal, lang, 0),
                  })}
                </p>
              </div>
            );
          })}
        </div>
        <p
          data-testid="admin-nation-init-summary-ex"
          className="text-[11px] font-mono-nums text-sky-300 break-words pt-1"
        >
          {t('admin.nation.init.summaryEx', {
            nationCr: formatNum(initCfg.nationCr, lang, 0),
            nationWp: formatNum(initCfg.nationWp, lang, 0),
            tier1Name,
            tier1Cr: formatNum(initCfg.baseSeedCrByTier[0] ?? 0, lang, 0),
          })}
        </p>
      </div>

      {/* Monthly Central Budget */}
      <div className="pt-2 border-t border-slate-800 space-y-2.5 min-w-0">
        <div className="text-xs font-semibold text-slate-200">
          {t('admin.nation.init.centralTitle')}
        </div>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2.5 cursor-pointer min-w-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 leading-snug">
              {t('admin.nation.init.centralEnabled')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.nation.init.centralEnabledHint')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-nation-init-central-enabled"
            checked={initCfg.centralBudget.enabled}
            onChange={(e) =>
              updateCentralBudget({ enabled: e.target.checked })
            }
            className="mt-0.5 w-4 h-4 accent-emerald-400 cursor-pointer shrink-0"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
          <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.nation.init.centralCr')}
            </label>
            <AdminFieldHint
              testId="admin-hint-nation-init-centralCr"
              text={t('admin.hint.nation-init.centralCr')}
            />
            <NumberTextInput
              data-testid="admin-nation-init-central-cr"
              value={initCfg.centralBudget.cr}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateCentralBudget({ cr: v ?? 0 })}
              className={inputCls}
            />
            <p
              data-testid="admin-nation-init-central-cr-ex"
              className="text-[11px] font-mono-nums text-emerald-300 break-words"
            >
              {t('admin.nation.init.centralCrEx', {
                cr: formatNum(initCfg.centralBudget.cr, lang, 0),
              })}
            </p>
          </div>

          <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.nation.init.centralWp')}
            </label>
            <AdminFieldHint
              testId="admin-hint-nation-init-centralWp"
              text={t('admin.hint.nation-init.centralWp')}
            />
            <NumberTextInput
              data-testid="admin-nation-init-central-wp"
              value={initCfg.centralBudget.wp}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateCentralBudget({ wp: v ?? 0 })}
              className={inputCls}
            />
            <p
              data-testid="admin-nation-init-central-wp-ex"
              className="text-[11px] font-mono-nums text-emerald-300 break-words"
            >
              {t('admin.nation.init.centralWpEx', {
                wp: formatNum(initCfg.centralBudget.wp, lang, 0),
              })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StarterGrantFactionFundsBlock({ onFlash }: NationBlockProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminGrantFactionFunds = useGameStore(
    (s) => s.adminGrantFactionFunds
  );

  const [faction, setFaction] = useState<'vss' | 'enemy'>('vss');
  const [crAmount, setCrAmount] = useState<number | null>(null);
  const [wpAmount, setWpAmount] = useState<number | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  const factionLabel =
    faction === 'vss'
      ? t('admin.starterGrant.factionVss')
      : t('admin.starterGrant.factionEnemy');
  const currentCr =
    faction === 'vss'
      ? Math.max(0, Math.round(pilot.nationFund ?? 0))
      : Math.max(0, Math.round(pilot.enemyFaction?.fundCr ?? 0));
  const currentWp =
    faction === 'vss'
      ? Math.max(0, Math.round(pilot.nationWp ?? 0))
      : Math.max(0, Math.round(pilot.enemyFaction?.fundWp ?? 0));

  const safeCr = crAmount && crAmount > 0 ? Math.floor(crAmount) : 0;
  const safeWp = wpAmount && wpAmount > 0 ? Math.floor(wpAmount) : 0;

  const handleGrant = () => {
    const res = adminGrantFactionFunds(faction, safeCr, safeWp);
    if (!res.ok) {
      const errText =
        res.reason === 'no_enemy_state'
          ? t('admin.starterGrant.errNoEnemy')
          : t('admin.starterGrant.errInvalid');
      setResult({ ok: false, text: errText });
      return;
    }

    let msg: string;
    if (safeCr > 0 && safeWp > 0) {
      msg = t('admin.starterGrant.resultBoth', {
        cr: formatNum(safeCr, lang, 0),
        wp: formatNum(safeWp, lang, 0),
        faction: factionLabel,
      });
    } else if (safeCr > 0) {
      msg = t('admin.starterGrant.resultCrOnly', {
        cr: formatNum(safeCr, lang, 0),
        faction: factionLabel,
      });
    } else {
      msg = t('admin.starterGrant.resultWpOnly', {
        wp: formatNum(safeWp, lang, 0),
        faction: factionLabel,
      });
    }
    setResult({ ok: true, text: msg });
    onFlash?.(msg);
  };

  const inputCls =
    'w-full h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100';

  return (
    <div
      data-testid="admin-starter-grant-funds-block"
      className="space-y-3 min-w-0"
    >
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
        <label
          htmlFor="admin-starter-grant-faction"
          className="block text-[11px] font-medium text-slate-300"
        >
          {t('admin.starterGrant.factionLabel')}
        </label>
        <AdminFieldHint
          testId="admin-hint-starter-grant-funds-faction"
          text={t('admin.hint.starter-grant-funds.faction')}
        />
        <select
          id="admin-starter-grant-faction"
          data-testid="admin-starter-grant-faction"
          value={faction}
          onChange={(e) => {
            setFaction(e.target.value === 'enemy' ? 'enemy' : 'vss');
            setResult(null);
          }}
          className="w-full sm:max-w-[260px] h-9 px-2.5 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
        >
          <option value="vss">{t('admin.starterGrant.factionVss')}</option>
          <option value="enemy">{t('admin.starterGrant.factionEnemy')}</option>
        </select>
        <p className="text-[11px] font-mono-nums text-slate-400 break-words">
          {faction === 'enemy' && !pilot.enemyFaction
            ? t('admin.starterGrant.noEnemyYet')
            : t('admin.starterGrant.currentFunds', {
                cr: formatNum(currentCr, lang, 0),
                wp: formatNum(currentWp, lang, 0),
              })}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
          <label className="block text-[11px] font-medium text-slate-300">
            {t('admin.starterGrant.crLabel')}
          </label>
          <AdminFieldHint
            testId="admin-hint-starter-grant-funds-cr"
            text={t('admin.hint.starter-grant-funds.cr')}
          />
          <NumberTextInput
            data-testid="admin-starter-grant-cr"
            value={crAmount}
            max={MAX_ADMIN_COUNT}
            placeholder="1.000.000"
            onChange={(v) => setCrAmount(v)}
            className={inputCls}
          />
          <p
            data-testid="admin-starter-grant-cr-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {t('admin.starterGrant.crEx', {
              cr: formatNum(safeCr, lang, 0),
              faction: factionLabel,
            })}
          </p>
        </div>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
          <label className="block text-[11px] font-medium text-slate-300">
            {t('admin.starterGrant.wpLabel')}
          </label>
          <AdminFieldHint
            testId="admin-hint-starter-grant-funds-wp"
            text={t('admin.hint.starter-grant-funds.wp')}
          />
          <NumberTextInput
            data-testid="admin-starter-grant-wp"
            value={wpAmount}
            max={MAX_ADMIN_COUNT}
            placeholder="5.000"
            onChange={(v) => setWpAmount(v)}
            className={inputCls}
          />
          <p
            data-testid="admin-starter-grant-wp-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {t('admin.starterGrant.wpEx', {
              wp: formatNum(safeWp, lang, 0),
              faction: factionLabel,
            })}
          </p>
        </div>
      </div>

      <div className="space-y-2 min-w-0">
        <button
          type="button"
          data-testid="admin-starter-grant-submit"
          onClick={handleGrant}
          className="min-h-[40px] px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.starterGrant.btn')}</span>
        </button>

        {result && (
          <p
            data-testid="admin-starter-grant-result"
            className={`text-xs font-mono-nums break-words ${
              result.ok ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {result.text}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------- FOE-ECON-1 ITEM 5: Kinh tế phe địch ----------

const ENEMY_ECONOMY_DOCTRINE_KEYS: readonly EnemyDoctrineReserveKey[] = [
  'hieu_chien',
  'phong_thu',
  'kinh_te',
  'can_bang',
];

export function NationEnemyEconomyBlock({ onFlash }: NationBlockProps) {
  const { lang, t, cfg, baseLifeCfg, commitConfig } =
    useNationConfigEditor(onFlash);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const econ: NationEnemyEconomyConfig =
    cfg.enemy.economy ?? DEFAULT_NATION_ENEMY_ECONOMY;
  const marchDays = baseLifeCfg.garrison.marchDaysPerHop ?? 3;

  const updateEconomy = (
    patch: Partial<NationEnemyEconomyConfig>,
    flashMsg?: string
  ) => {
    commitConfig(
      {
        ...cfg,
        enemy: {
          ...cfg.enemy,
          economy: {
            ...econ,
            ...patch,
            reservePctByDoctrine: {
              ...econ.reservePctByDoctrine,
              ...(patch.reservePctByDoctrine ?? {}),
            },
          },
        },
      },
      flashMsg
    );
  };

  const updateMarchDays = (days: number) => {
    const safeDays = Math.max(0, Math.min(MAX_ADMIN_COUNT, Math.floor(days)));
    adminUpdateConfig({
      baseLife: {
        ...baseLifeCfg,
        garrison: {
          ...baseLifeCfg.garrison,
          marchDaysPerHop: safeDays,
        },
      },
    });
  };

  const handleReset = () => {
    commitConfig(
      {
        ...cfg,
        enemy: {
          ...cfg.enemy,
          economy: {
            ...DEFAULT_NATION_ENEMY_ECONOMY,
            reservePctByDoctrine: {
              ...DEFAULT_NATION_ENEMY_ECONOMY.reservePctByDoctrine,
            },
          },
        },
      },
      t('admin.nation.enemyEconomy.resetBtn')
    );
    adminUpdateConfig({
      baseLife: {
        ...baseLifeCfg,
        garrison: {
          ...baseLifeCfg.garrison,
          marchDaysPerHop: 3,
        },
      },
    });
  };

  const sampleTotal = Math.round((1000 * econ.incomeMultPct) / 100);
  const splitBasePct = baseLifeCfg.economy.splitBasePct;
  const sampleBaseShare = Math.round((sampleTotal * splitBasePct) / 100);
  const sampleNationShare = Math.max(0, sampleTotal - sampleBaseShare);

  return (
    <div
      data-testid="admin-nation-enemy-economy-block"
      className="space-y-3 min-w-0 w-full"
    >
      {/* Master & Battle Fund toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-semibold text-slate-100">
              {t('admin.nation.enemyEconomy.enabled')}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug break-words">
              {t('admin.nation.enemyEconomy.enabledHint')}
            </p>
          </div>
          <input
            type="checkbox"
            data-testid="admin-enemy-econ-enabled"
            checked={econ.enabled}
            onChange={(e) => updateEconomy({ enabled: e.target.checked })}
            className="w-4 h-4 mt-0.5 accent-emerald-500 cursor-pointer shrink-0"
          />
        </div>

        <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-semibold text-slate-100">
              {t('admin.nation.enemyEconomy.battleFundEnabled')}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug break-words">
              {t('admin.nation.enemyEconomy.battleFundHint')}
            </p>
          </div>
          <input
            type="checkbox"
            data-testid="admin-enemy-econ-battle-fund"
            checked={econ.battleFundEnabled}
            onChange={(e) =>
              updateEconomy({ battleFundEnabled: e.target.checked })
            }
            className="w-4 h-4 mt-0.5 accent-emerald-500 cursor-pointer shrink-0"
          />
        </div>
      </div>

      {/* Income mult, refill max, supply threshold, recruit march days */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0 block">
          <span className="text-[11px] font-semibold text-slate-200 block">
            {t('admin.nation.enemyEconomy.incomeMultPct')}
          </span>
          <LiveNumberInput
            testId="admin-enemy-econ-income-mult"
            value={econ.incomeMultPct}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => updateEconomy({ incomeMultPct: v })}
          />
          <p
            data-testid="admin-enemy-econ-income-mult-ex"
            className="text-[11px] font-mono-nums text-emerald-300 leading-snug break-words"
          >
            {t('admin.nation.enemyEconomy.incomeMultEx', {
              pct: formatNum(econ.incomeMultPct, lang, 0),
              base: formatNum(sampleBaseShare, lang, 0),
              nation: formatNum(sampleNationShare, lang, 0),
            })}
          </p>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0 block">
          <span className="text-[11px] font-semibold text-slate-200 block">
            {t('admin.nation.enemyEconomy.refillMaxPerMonth')}
          </span>
          <LiveNumberInput
            testId="admin-enemy-econ-refill-max"
            value={econ.refillMaxPerMonth}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => updateEconomy({ refillMaxPerMonth: v })}
          />
          <p
            data-testid="admin-enemy-econ-refill-max-ex"
            className="text-[11px] font-mono-nums text-emerald-300 leading-snug break-words"
          >
            {econ.refillMaxPerMonth <= 0
              ? t('admin.nation.enemyEconomy.refillMaxUnlimitedEx')
              : t('admin.nation.enemyEconomy.refillMaxLimitedEx', {
                  max: formatNum(econ.refillMaxPerMonth, lang, 0),
                })}
          </p>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0 block">
          <span className="text-[11px] font-semibold text-slate-200 block">
            {t('admin.nation.enemyEconomy.supplyBuyBelow')}
          </span>
          <LiveNumberInput
            testId="admin-enemy-econ-supply-below"
            value={econ.supplyBuyBelow}
            min={0}
            max={100}
            onCommit={(v) => updateEconomy({ supplyBuyBelow: v })}
          />
          <p
            data-testid="admin-enemy-econ-supply-below-ex"
            className="text-[11px] font-mono-nums text-emerald-300 leading-snug break-words"
          >
            {t('admin.nation.enemyEconomy.supplyBuyBelowEx', {
              pct: formatNum(econ.supplyBuyBelow, lang, 0),
            })}
          </p>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0 block">
          <span className="text-[11px] font-semibold text-slate-200 block">
            {t('admin.nation.enemyEconomy.marchDaysPerHop')}
          </span>
          <LiveNumberInput
            testId="admin-enemy-econ-march-days"
            value={marchDays}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={updateMarchDays}
          />
          <p
            data-testid="admin-enemy-econ-march-days-ex"
            className="text-[11px] font-mono-nums text-emerald-300 leading-snug break-words"
          >
            {marchDays <= 0
              ? t('admin.nation.enemyEconomy.marchInstantEx')
              : t('admin.nation.enemyEconomy.marchDaysEx', {
                  days: formatNum(marchDays * 2, lang, 0),
                })}
          </p>
        </label>
      </div>

      {/* Reserve % by doctrine */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div>
          <div className="text-xs font-semibold text-slate-100">
            {t('admin.nation.enemyEconomy.reserveTitle')}
          </div>
          <p className="text-[11px] text-slate-400 leading-snug">
            {t('admin.nation.enemyEconomy.reserveNote')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ENEMY_ECONOMY_DOCTRINE_KEYS.map((key) => {
            const pct = econ.reservePctByDoctrine[key];
            const spendable = Math.max(
              0,
              50000 - Math.floor((50000 * pct) / 100)
            );
            return (
              <label key={key} className="space-y-1 min-w-0 block">
                <span className="text-[11px] font-medium text-slate-200 block">
                  {t(
                    `admin.nation.enemyEconomy.reserve.${key}` as TranslationKey
                  )}
                </span>
                <LiveNumberInput
                  testId={`admin-enemy-econ-reserve-${key}`}
                  value={pct}
                  min={0}
                  max={100}
                  onCommit={(v) =>
                    updateEconomy({
                      reservePctByDoctrine: {
                        ...econ.reservePctByDoctrine,
                        [key]: v,
                      },
                    })
                  }
                />
                <p
                  data-testid={`admin-enemy-econ-reserve-${key}-ex`}
                  className="text-[11px] font-mono-nums text-rose-300 leading-snug break-words"
                >
                  {t('admin.nation.enemyEconomy.reserveEx', {
                    pct: formatNum(pct, lang, 0),
                    spendable: formatNum(spendable, lang, 0),
                  })}
                </p>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="admin-enemy-econ-reset"
          onClick={handleReset}
          className="min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.nation.enemyEconomy.resetBtn')}</span>
        </button>
      </div>
    </div>
  );
}

const STORYTELLER_MODES: readonly StorytellerMode[] = [
  'deu_dan',
  'don_dap',
  'ngau_nhien',
];

const STORYTELLER_DOCTRINE_KEYS: readonly EnemyDoctrineReserveKey[] = [
  'hieu_chien',
  'phong_thu',
  'kinh_te',
  'can_bang',
];

export function NationStorytellerAdminBlock({ onFlash }: NationBlockProps) {
  const { lang, t } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const pilot = useGameStore((s) => s.pilot);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);
  const adminSpawnWorldOp = useGameStore((s) => s.adminSpawnWorldOp);
  const adminClearWorldOps = useGameStore((s) => s.adminClearWorldOps);

  const cfg = sanitizeStorytellerConfig(adminConfig.storyteller);
  const pilotSt = getPilotStorytellerState(pilot);

  const [spawnKind, setSpawnKind] = useState<WorldOpKind>('pha_hoai');
  const [spawnFaction, setSpawnFaction] = useState<WorldOpFaction>('hostile');

  const commitStoryteller = (next: StorytellerConfig, flashMsg?: string) => {
    adminUpdateConfig({ storyteller: sanitizeStorytellerConfig(next) });
    if (flashMsg && onFlash) onFlash(flashMsg);
  };

  const updateOpRow = (
    opId: string,
    updater: (row: WorldOpRowConfig) => WorldOpRowConfig
  ) => {
    commitStoryteller({
      ...cfg,
      ops: cfg.ops.map((row) => (row.id === opId ? updater(row) : row)),
    });
  };

  const handleReset = () => {
    commitStoryteller(
      cloneStorytellerConfig(DEFAULT_STORYTELLER_CONFIG),
      t('admin.storyteller.resetDone')
    );
  };

  const handleSpawnNow = () => {
    const res = adminSpawnWorldOp(spawnFaction, spawnKind);
    if (onFlash) {
      if (res.ok && res.op) {
        const opRow = cfg.ops.find((o) => o.id === res.op!.kind);
        const opName = opRow
          ? lang === 'en'
            ? opRow.nameEn
            : opRow.nameVi
          : res.op.kind;
        const facName =
          spawnFaction === 'allied'
            ? t('admin.storyteller.testFactionAllied')
            : t('admin.storyteller.testFactionHostile');
        onFlash(
          t('admin.storyteller.spawnOk', {
            op: opName,
            faction: facName,
          })
        );
      } else {
        onFlash(t('admin.storyteller.spawnFail'));
      }
    }
  };

  const handleClearAll = () => {
    adminClearWorldOps();
    if (onFlash) onFlash(t('admin.storyteller.cleared'));
  };

  const hieuChienMult = cfg.doctrineMult.hieu_chien ?? 125;
  const effHieuChien = (cfg.pointsPerDay * hieuChienMult) / 100;
  const phaHoaiRow = cfg.ops.find((o) => o.id === 'pha_hoai');
  const phaHoaiCost = phaHoaiRow?.cost ?? 120;
  const phaHoaiApproxDays =
    effHieuChien > 0 ? Math.max(1, Math.round(phaHoaiCost / effHieuChien)) : 0;
  const growth2YrMult = 1 + (cfg.growthPctPerYear / 100) * 2;
  const growth2YrPts = cfg.pointsPerDay * growth2YrMult;
  const totalEnabledWeight = cfg.ops
    .filter((o) => o.enabled)
    .reduce((acc, o) => acc + Math.max(0, o.weight), 0);

  return (
    <div
      data-testid="admin-nation-storyteller-block"
      className="space-y-3 min-w-0"
    >
      {/* Switch + live runtime summary */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            data-testid="admin-storyteller-enabled"
            checked={cfg.enabled}
            onChange={(e) =>
              commitStoryteller({ ...cfg, enabled: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 accent-teal-500 cursor-pointer shrink-0"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100">
              {t('admin.storyteller.enabled')}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              {t('admin.storyteller.enabledDesc')}
            </p>
          </div>
        </label>
        <div className="text-[11px] font-mono-nums text-slate-300 pt-1 border-t border-slate-800/80">
          {t('admin.storyteller.activeSummary', {
            active: pilotSt.ops.length,
            hostilePts: formatNum(pilotSt.byFaction.hostile.points, lang, 1),
            alliedPts: formatNum(pilotSt.byFaction.allied.points, lang, 1),
          })}
        </div>
      </div>

      {/* Mode select with one-line meaning for each mode */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.storyteller.modeTitle')}
          </span>
          <select
            data-testid="admin-storyteller-mode"
            value={cfg.mode}
            onChange={(e) =>
              commitStoryteller({
                ...cfg,
                mode: e.target.value as StorytellerMode,
              })
            }
            className="w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            {STORYTELLER_MODES.map((m) => (
              <option key={m} value={m}>
                {t(`admin.storyteller.mode.${m}` as TranslationKey)}
              </option>
            ))}
          </select>
        </label>
        <div className="space-y-1 text-[11px] leading-snug">
          {STORYTELLER_MODES.map((m) => (
            <div
              key={m}
              className={
                cfg.mode === m
                  ? 'text-teal-300 font-medium'
                  : 'text-slate-400'
              }
            >
              • {t(`admin.storyteller.modeMeaning.${m}` as TranslationKey)}
            </div>
          ))}
        </div>
      </div>

      {/* Core pacing numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.storyteller.pointsPerDay')}
          </span>
          <LiveNumberInput
            testId="admin-storyteller-pointsPerDay"
            value={cfg.pointsPerDay}
            min={0}
            max={MAX_ADMIN_COUNT}
            integer={false}
            step={0.5}
            onCommit={(v) => commitStoryteller({ ...cfg, pointsPerDay: v })}
          />
          <span
            data-testid="admin-storyteller-pointsPerDay-ex"
            className="text-[10px] font-mono-nums text-teal-300 block leading-snug"
          >
            {t('admin.storyteller.pointsPerDayEx', {
              pts: formatNum(cfg.pointsPerDay, lang, 1),
              mult: formatNum(hieuChienMult, lang, 0),
              eff: formatNum(effHieuChien, lang, 1),
              cost: formatNum(phaHoaiCost, lang, 0),
              days: formatNum(phaHoaiApproxDays, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.storyteller.growthPctPerYear')}
          </span>
          <LiveNumberInput
            testId="admin-storyteller-growthPctPerYear"
            value={cfg.growthPctPerYear}
            min={0}
            max={MAX_ADMIN_COUNT}
            integer={false}
            step={1}
            onCommit={(v) =>
              commitStoryteller({ ...cfg, growthPctPerYear: v })
            }
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.storyteller.growthPctPerYearEx', {
              mult: formatNum(growth2YrMult, lang, 2),
              eff: formatNum(growth2YrPts, lang, 1),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.storyteller.quietDaysAfterBig')}
          </span>
          <LiveNumberInput
            testId="admin-storyteller-quietDaysAfterBig"
            value={cfg.quietDaysAfterBig}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) =>
              commitStoryteller({ ...cfg, quietDaysAfterBig: v })
            }
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.storyteller.quietDaysAfterBigEx', {
              until: formatNum(10 + cfg.quietDaysAfterBig, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.storyteller.quietDaysAfterSmall')}
          </span>
          <LiveNumberInput
            testId="admin-storyteller-quietDaysAfterSmall"
            value={cfg.quietDaysAfterSmall}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) =>
              commitStoryteller({ ...cfg, quietDaysAfterSmall: v })
            }
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.storyteller.quietDaysAfterSmallEx', {
              until: formatNum(10 + cfg.quietDaysAfterSmall, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0 sm:col-span-2">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.storyteller.maxActiveOps')}
          </span>
          <LiveNumberInput
            testId="admin-storyteller-maxActiveOps"
            value={cfg.maxActiveOps}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => commitStoryteller({ ...cfg, maxActiveOps: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {cfg.maxActiveOps === 0
              ? t('admin.storyteller.maxActiveOpsUnlimitedEx')
              : t('admin.storyteller.maxActiveOpsLimitedEx', {
                  max: formatNum(cfg.maxActiveOps, lang, 0),
                })}
          </span>
        </label>
      </div>

      {/* Hostile doctrine multipliers */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-100">
          {t('admin.storyteller.doctrineMultTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {STORYTELLER_DOCTRINE_KEYS.map((key) => {
            const mult = cfg.doctrineMult[key] ?? 100;
            const eff = (cfg.pointsPerDay * mult) / 100;
            return (
              <label key={key} className="space-y-1 min-w-0 block">
                <span className="text-[11px] font-medium text-slate-200 block">
                  {t(
                    `admin.nation.enemyEconomy.reserve.${key}` as TranslationKey
                  )}
                </span>
                <LiveNumberInput
                  testId={`admin-storyteller-doctrine-${key}`}
                  value={mult}
                  min={0}
                  max={MAX_ADMIN_COUNT}
                  onCommit={(v) =>
                    commitStoryteller({
                      ...cfg,
                      doctrineMult: {
                        ...cfg.doctrineMult,
                        [key]: v,
                      },
                    })
                  }
                />
                <span className="text-[10px] font-mono-nums text-rose-300 block leading-snug">
                  {t('admin.storyteller.doctrineMultEx', {
                    pts: formatNum(cfg.pointsPerDay, lang, 1),
                    mult: formatNum(mult, lang, 0),
                    eff: formatNum(eff, lang, 1),
                  })}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* VSS posture policy multipliers */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-100">
          {t('admin.storyteller.policyMultTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {STORYTELLER_POSTURE_POLICY_IDS.map((pid) => {
            const mult = cfg.policyMult[pid] ?? 100;
            const eff = (cfg.pointsPerDay * mult) / 100;
            return (
              <label key={pid} className="space-y-1 min-w-0 block">
                <span className="text-[11px] font-medium text-slate-200 block">
                  {t(`admin.storyteller.policy.${pid}` as TranslationKey)}
                </span>
                <LiveNumberInput
                  testId={`admin-storyteller-policy-${pid}`}
                  value={mult}
                  min={0}
                  max={MAX_ADMIN_COUNT}
                  onCommit={(v) =>
                    commitStoryteller({
                      ...cfg,
                      policyMult: {
                        ...cfg.policyMult,
                        [pid]: v,
                      },
                    })
                  }
                />
                <span className="text-[10px] font-mono-nums text-sky-300 block leading-snug">
                  {t('admin.storyteller.policyMultEx', {
                    pts: formatNum(cfg.pointsPerDay, lang, 1),
                    mult: formatNum(mult, lang, 0),
                    eff: formatNum(eff, lang, 1),
                  })}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* World operations table */}
      <div className="space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-100">
          {t('admin.storyteller.opsTitle')}
        </div>
        {cfg.ops.map((row) => {
          const sharePct =
            row.enabled && totalEnabledWeight > 0
              ? (row.weight / totalEnabledWeight) * 100
              : 0;
          const approxDays =
            effHieuChien > 0
              ? Math.max(1, Math.round(row.cost / effHieuChien))
              : 0;
          const p = row.params ?? {};
          return (
            <div
              key={row.id}
              data-testid={`admin-storyteller-op-${row.id}`}
              className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2.5 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid={`admin-storyteller-op-enabled-${row.id}`}
                    checked={row.enabled}
                    onChange={(e) =>
                      updateOpRow(row.id, (cur) => ({
                        ...cur,
                        enabled: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-teal-500 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-slate-100">
                    {lang === 'en' ? row.nameEn : row.nameVi}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    ({row.id})
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.storyteller.opWeight')}
                  </span>
                  <LiveNumberInput
                    testId={`admin-storyteller-op-weight-${row.id}`}
                    value={row.weight}
                    min={0}
                    max={MAX_ADMIN_COUNT}
                    onCommit={(v) =>
                      updateOpRow(row.id, (cur) => ({ ...cur, weight: v }))
                    }
                  />
                  <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
                    {t('admin.storyteller.opWeightEx', {
                      pct: formatNum(sharePct, lang, 0),
                      w: formatNum(row.weight, lang, 0),
                      total: formatNum(totalEnabledWeight, lang, 0),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.storyteller.opCost')}
                  </span>
                  <LiveNumberInput
                    testId={`admin-storyteller-op-cost-${row.id}`}
                    value={row.cost}
                    min={0}
                    max={MAX_ADMIN_COUNT}
                    onCommit={(v) =>
                      updateOpRow(row.id, (cur) => ({ ...cur, cost: v }))
                    }
                  />
                  <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
                    {t('admin.storyteller.opCostEx', {
                      eff: formatNum(effHieuChien, lang, 1),
                      days: formatNum(approxDays, lang, 0),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.storyteller.opCountdown')}
                  </span>
                  <LiveNumberInput
                    testId={`admin-storyteller-op-countdown-${row.id}`}
                    value={row.countdownDays}
                    min={0}
                    max={MAX_ADMIN_COUNT}
                    onCommit={(v) =>
                      updateOpRow(row.id, (cur) => ({
                        ...cur,
                        countdownDays: v,
                      }))
                    }
                  />
                  <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
                    {t('admin.storyteller.opCountdownEx', {
                      days: formatNum(row.countdownDays, lang, 0),
                    })}
                  </span>
                </label>

                <label className="space-y-1 block min-w-0">
                  <span className="text-[11px] font-medium text-slate-300 block">
                    {t('admin.storyteller.opDuration')}
                  </span>
                  <LiveNumberInput
                    testId={`admin-storyteller-op-duration-${row.id}`}
                    value={row.durationDays}
                    min={1}
                    max={MAX_ADMIN_COUNT}
                    onCommit={(v) =>
                      updateOpRow(row.id, (cur) => ({
                        ...cur,
                        durationDays: v,
                      }))
                    }
                  />
                  <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
                    {t('admin.storyteller.opDurationEx', {
                      days: formatNum(row.durationDays, lang, 0),
                    })}
                  </span>
                </label>
              </div>

              {/* Op-specific numeric parameters */}
              {row.id === 'tong_tan_cong' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800/70">
                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.raidsCount')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-raidsCount"
                      value={p.raidsCount ?? 5}
                      min={1}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, raidsCount: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.raidsCountEx', {
                        n: formatNum(p.raidsCount ?? 5, lang, 0),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.shipPct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-shipPct"
                      value={p.shipPct ?? 20}
                      min={0}
                      max={100}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, shipPct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.shipPctEx', {
                        extra: formatNum(
                          Math.round((10 * (p.shipPct ?? 20)) / 100),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.clashMultPct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-clashMultPct"
                      value={p.clashMultPct ?? 200}
                      min={0}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, clashMultPct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.clashMultPctEx', {
                        after: formatNum(
                          Math.min(100, (20 * (p.clashMultPct ?? 200)) / 100),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>
                </div>
              )}

              {row.id === 'pha_hoai' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-slate-800/70">
                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.supplyDecayPct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-supplyDecayPct"
                      value={p.supplyDecayPct ?? 100}
                      min={0}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, supplyDecayPct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.supplyDecayPctEx', {
                        after: formatNum(
                          10 * (1 + (p.supplyDecayPct ?? 100) / 100),
                          lang,
                          1
                        ),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.incomePct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-incomePct"
                      value={p.incomePct ?? -20}
                      min={-100}
                      max={100}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, incomePct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.incomePctEx', {
                        after: formatNum(
                          Math.max(
                            0,
                            Math.round(10000 * (1 + (p.incomePct ?? -20) / 100))
                          ),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.radarDamagePct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-radarDamagePct"
                      value={p.radarDamagePct ?? -10}
                      min={-100}
                      max={100}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, radarDamagePct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.radarDamagePctEx', {
                        after: formatNum(
                          Math.max(
                            0,
                            Math.round(
                              1000 * (1 + (p.radarDamagePct ?? -10) / 100)
                            )
                          ),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.radarCritRatePct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-radarCritRatePct"
                      value={p.radarCritRatePct ?? -5}
                      min={-100}
                      max={100}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, radarCritRatePct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.radarCritRatePctEx', {
                        after: formatNum(
                          Math.max(0, 25 + (p.radarCritRatePct ?? -5)),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.reinforceLevelPlus')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-reinforceLevelPlus"
                      value={p.reinforceLevelPlus ?? 2}
                      min={0}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, reinforceLevelPlus: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.reinforceLevelPlusEx', {
                        after: formatNum(
                          20 + (p.reinforceLevelPlus ?? 2),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>
                </div>
              )}

              {row.id === 'phan_cong' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800/70">
                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.reactionChancePct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-reactionChancePct"
                      value={p.reactionChancePct ?? 40}
                      min={0}
                      max={100}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, reactionChancePct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.reactionChancePctEx', {
                        count: formatNum(
                          Math.round((10 * (p.reactionChancePct ?? 40)) / 100),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.rewardMultPct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-rewardMultPct"
                      value={p.rewardMultPct ?? 150}
                      min={0}
                      max={MAX_ADMIN_COUNT}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, rewardMultPct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.rewardMultPctEx', {
                        cr: formatNum(
                          Math.round((300 * (p.rewardMultPct ?? 150)) / 100),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>

                  <label className="space-y-1 block min-w-0">
                    <span className="text-[11px] font-medium text-slate-300 block">
                      {t('admin.storyteller.param.siegeHpLossPct')}
                    </span>
                    <LiveNumberInput
                      testId="admin-storyteller-param-siegeHpLossPct"
                      value={p.siegeHpLossPct ?? 25}
                      min={0}
                      max={100}
                      onCommit={(v) =>
                        updateOpRow(row.id, (cur) => ({
                          ...cur,
                          params: { ...cur.params, siegeHpLossPct: v },
                        }))
                      }
                    />
                    <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                      {t('admin.storyteller.param.siegeHpLossPctEx', {
                        dmg: formatNum(
                          Math.round((1000 * (p.siegeHpLossPct ?? 25)) / 100),
                          lang,
                          0
                        ),
                      })}
                    </span>
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Testing controls */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-100">
          {t('admin.storyteller.testTitle')}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            data-testid="admin-storyteller-spawn-faction"
            value={spawnFaction}
            onChange={(e) =>
              setSpawnFaction(e.target.value as WorldOpFaction)
            }
            className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            <option value="hostile">
              {t('admin.storyteller.testFactionHostile')}
            </option>
            <option value="allied">
              {t('admin.storyteller.testFactionAllied')}
            </option>
          </select>

          <select
            data-testid="admin-storyteller-spawn-kind"
            value={spawnKind}
            onChange={(e) => setSpawnKind(e.target.value as WorldOpKind)}
            className="h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs text-slate-100"
          >
            {cfg.ops.map((row) => (
              <option key={row.id} value={row.id}>
                {lang === 'en' ? row.nameEn : row.nameVi}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="admin-storyteller-spawn-btn"
            onClick={handleSpawnNow}
            className="min-h-[36px] px-3 rounded border border-teal-500/50 bg-teal-500/15 hover:bg-teal-500/25 text-teal-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('admin.storyteller.spawnNowBtn')}</span>
          </button>

          <button
            type="button"
            data-testid="admin-storyteller-clear-btn"
            onClick={handleClearAll}
            className="min-h-[36px] px-3 rounded border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('admin.storyteller.clearAllBtn')}</span>
          </button>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="admin-storyteller-reset"
          onClick={handleReset}
          className="min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.nation.enemyEconomy.resetBtn')}</span>
        </button>
      </div>
    </div>
  );
}

const CONVOY_BAND_KEYS: readonly (keyof SupplyConvoyAmbushByBand)[] = [
  'rat_an_toan',
  'an_toan',
  'trung_binh',
  'nguy_hiem',
  'nguy_hiem_cao',
];

export function SupplyConvoysAdminBlock({ onFlash }: NationBlockProps) {
  const { t, lang } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const cfg = sanitizeSupplyConvoysConfig(adminConfig.supplyConvoys);

  const commit = (next: SupplyConvoysConfig, flashMsg?: string) => {
    adminUpdateConfig({ supplyConvoys: sanitizeSupplyConvoysConfig(next) });
    if (flashMsg && onFlash) onFlash(flashMsg);
  };

  return (
    <div
      data-testid="admin-supply-convoys-block"
      className="space-y-3 min-w-0"
    >
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            data-testid="admin-supply-convoys-enabled"
            checked={cfg.enabled}
            onChange={(e) => commit({ ...cfg, enabled: e.target.checked })}
            className="mt-0.5 h-4 w-4 accent-teal-500 cursor-pointer"
          />
          <span className="min-w-0">
            <span className="text-xs font-semibold text-slate-100 block">
              {t('admin.supplyConvoys.enabled')}
            </span>
            <span className="text-[11px] text-slate-400 block">
              {t('admin.supplyConvoys.enabledDesc')}
            </span>
          </span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.triggerBelowSupply')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-triggerBelowSupply"
            value={cfg.triggerBelowSupply}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => commit({ ...cfg, triggerBelowSupply: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.supplyConvoys.triggerBelowSupplyEx', {
              val: formatNum(cfg.triggerBelowSupply, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.targetSupply')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-targetSupply"
            value={cfg.targetSupply}
            min={0}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => commit({ ...cfg, targetSupply: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.supplyConvoys.targetSupplyEx', {
              cargo: formatNum(Math.max(0, cfg.targetSupply - 30), lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.daysPerHop')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-daysPerHop"
            value={cfg.daysPerHop}
            min={1}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => commit({ ...cfg, daysPerHop: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.supplyConvoys.daysPerHopEx', {
              days: formatNum(cfg.daysPerHop * 3, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.pirateAmbushBonusPct')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-pirateAmbushBonusPct"
            value={cfg.pirateAmbushBonusPct}
            min={0}
            max={100}
            onCommit={(v) => commit({ ...cfg, pirateAmbushBonusPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
            {t('admin.supplyConvoys.pirateAmbushBonusPctEx', {
              pct: formatNum(
                Math.min(100, cfg.ambushByBand.trung_binh + cfg.pirateAmbushBonusPct),
                lang,
                0
              ),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.ambushMissionDays')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-ambushMissionDays"
            value={cfg.ambushMissionDays}
            min={1}
            max={MAX_ADMIN_COUNT}
            onCommit={(v) => commit({ ...cfg, ambushMissionDays: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.supplyConvoys.ambushMissionDaysEx', {
              day: formatNum(10 + cfg.ambushMissionDays, lang, 0),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.ambushLossCargoPct')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-ambushLossCargoPct"
            value={cfg.ambushLossCargoPct}
            min={0}
            max={100}
            onCommit={(v) => commit({ ...cfg, ambushLossCargoPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
            {t('admin.supplyConvoys.ambushLossCargoPctEx', {
              left: formatNum(
                Math.round(40 * (1 - cfg.ambushLossCargoPct / 100)),
                lang,
                0
              ),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.interceptLossCargoPct')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-interceptLossCargoPct"
            value={cfg.interceptLossCargoPct}
            min={0}
            max={100}
            onCommit={(v) => commit({ ...cfg, interceptLossCargoPct: v })}
          />
          <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
            {t('admin.supplyConvoys.interceptLossCargoPctEx', {
              left: formatNum(
                Math.round(40 * (1 - cfg.interceptLossCargoPct / 100)),
                lang,
                0
              ),
            })}
          </span>
        </label>

        <label className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1 block min-w-0">
          <span className="text-[11px] font-medium text-slate-200 block">
            {t('admin.supplyConvoys.interceptCreditSharePct')}
          </span>
          <LiveNumberInput
            testId="admin-supply-convoys-interceptCreditSharePct"
            value={cfg.interceptCreditSharePct}
            min={0}
            max={100}
            onCommit={(v) => commit({ ...cfg, interceptCreditSharePct: v })}
          />
          <span className="text-[10px] font-mono-nums text-teal-300 block leading-snug">
            {t('admin.supplyConvoys.interceptCreditSharePctEx', {
              cr: formatNum(
                Math.round((1000 * cfg.interceptCreditSharePct) / 100),
                lang,
                0
              ),
            })}
          </span>
        </label>
      </div>

      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-2 min-w-0">
        <div className="text-xs font-semibold text-slate-100">
          {t('admin.supplyConvoys.ambushByBandTitle')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {CONVOY_BAND_KEYS.map((bandKey) => {
            const pct = cfg.ambushByBand[bandKey] ?? 0;
            const anyIn6 = Math.round((1 - Math.pow(1 - pct / 100, 6)) * 100);
            return (
              <label key={bandKey} className="space-y-1 block min-w-0">
                <span className="text-[11px] font-medium text-slate-200 block">
                  {bandKey}
                </span>
                <LiveNumberInput
                  testId={`admin-supply-convoys-band-${bandKey}`}
                  value={pct}
                  min={0}
                  max={100}
                  onCommit={(v) =>
                    commit({
                      ...cfg,
                      ambushByBand: { ...cfg.ambushByBand, [bandKey]: v },
                    })
                  }
                />
                <span className="text-[10px] font-mono-nums text-amber-300 block leading-snug">
                  {t('admin.supplyConvoys.ambushBandEx', {
                    pct: formatNum(anyIn6, lang, 0),
                  })}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="admin-supply-convoys-reset"
          onClick={() =>
            commit(
              cloneSupplyConvoysConfig(DEFAULT_SUPPLY_CONVOYS_CONFIG),
              t('admin.supplyConvoys.resetDone')
            )
          }
          className="min-h-[36px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('admin.nation.enemyEconomy.resetBtn')}</span>
        </button>
      </div>
    </div>
  );
}



