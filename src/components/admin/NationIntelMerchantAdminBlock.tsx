import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  DEFAULT_INTEL_MERCHANT_CONFIG,
  sanitizeIntelMerchantConfig,
  sanitizeNationConfig,
} from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { formatThousands } from '../../utils/numberInput';
import { NumberTextInput } from '../NumberTextInput';
import { AdminFieldHint } from './AdminFieldHint';
import type {
  NationConfig,
  NationIntelMerchantConfig,
  NationIntelMerchantDurationConfig,
  NationIntelMerchantSummonConfig,
  NationIntelMerchantWeightsConfig,
} from '../../types/game';

interface NationIntelMerchantAdminBlockProps {
  onFlash?: (msg: string) => void;
}

const MAX_ADMIN_COUNT = 999_999_999;
const MAX_PERCENT = 100;

const INPUT_CLS =
  'w-full h-8 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums text-slate-100';

function cloneDefaultIntelMerchant(): NationIntelMerchantConfig {
  return {
    ...DEFAULT_INTEL_MERCHANT_CONFIG,
    weights: { ...DEFAULT_INTEL_MERCHANT_CONFIG.weights },
    durationDays: { ...DEFAULT_INTEL_MERCHANT_CONFIG.durationDays },
    summon: { ...DEFAULT_INTEL_MERCHANT_CONFIG.summon },
  };
}

function formatDecimal(val: number, lang: 'vi' | 'en'): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = Math.round(val * 100) / 100;
  const str = Number.isInteger(rounded) ? String(rounded) : String(rounded);
  return lang === 'vi' ? str.replace('.', ',') : str;
}

interface DecimalNumberInputProps {
  testId: string;
  value: number;
  min?: number;
  max: number;
  onChange: (next: number) => void;
  ariaLabel?: string;
}

function DecimalNumberInput({
  testId,
  value,
  min = 0,
  max,
  onChange,
  ariaLabel,
}: DecimalNumberInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    const parsedDraft = Number(draft.trim().replace(',', '.'));
    if (!Number.isFinite(parsedDraft) || parsedDraft !== value) {
      setDraft(String(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const clamp = (n: number) => Math.max(min, Math.min(max, n));

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      data-testid={testId}
      aria-label={ariaLabel}
      value={draft}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const normalized = raw.trim().replace(',', '.');
        if (
          normalized === '' ||
          normalized === '.' ||
          normalized.endsWith('.')
        ) {
          return;
        }
        const parsed = Number(normalized);
        if (!Number.isFinite(parsed)) return;
        onChange(clamp(parsed));
      }}
      onBlur={() => {
        const normalized = draft.trim().replace(',', '.');
        const parsed = Number(normalized);
        if (normalized === '' || !Number.isFinite(parsed)) {
          setDraft(String(value));
          return;
        }
        const clamped = clamp(parsed);
        setDraft(String(clamped));
        onChange(clamped);
      }}
      className={INPUT_CLS}
    />
  );
}

export function NationIntelMerchantAdminBlock({
  onFlash,
}: NationIntelMerchantAdminBlockProps) {
  const { t, lang } = useI18n();
  const adminConfig = useGameStore((s) => s.adminConfig);
  const baseStates = useGameStore((s) => s.pilot.baseStates);
  const adminUpdateConfig = useGameStore((s) => s.adminUpdateConfig);

  const cfg: NationConfig = useMemo(
    () => sanitizeNationConfig(adminConfig.nation),
    [adminConfig.nation]
  );
  const merchantCfg: NationIntelMerchantConfig = useMemo(
    () => sanitizeIntelMerchantConfig(cfg.intelMerchant),
    [cfg.intelMerchant]
  );

  // Keep typed weights in UI state so invalid sums (e.g. 70/40/5) stay visible
  // with a warning while engine sanitizeNationConfig continues to normalize.
  const [weightDraft, setWeightDraft] =
    useState<NationIntelMerchantWeightsConfig>(() => ({
      ...merchantCfg.weights,
    }));

  const heldBases = useMemo(() => {
    const alliedCount = Object.values(baseStates ?? {}).filter(
      (st) => st?.faction === 'allied'
    ).length;
    return alliedCount > 0 ? alliedCount : 8;
  }, [baseStates]);

  const commitConfig = (next: NationConfig, flashMsg?: string) => {
    adminUpdateConfig({ nation: sanitizeNationConfig(next) });
    if (flashMsg) onFlash?.(flashMsg);
  };

  const updateMerchant = (patch: Partial<NationIntelMerchantConfig>) => {
    commitConfig({
      ...cfg,
      intelMerchant: sanitizeIntelMerchantConfig({
        ...merchantCfg,
        ...patch,
      }),
    });
  };

  const updateWeight = (
    key: keyof NationIntelMerchantWeightsConfig,
    val: number | null
  ) => {
    const safeVal = Math.max(0, Math.min(MAX_PERCENT, Math.floor(val ?? 0)));
    const nextDraft: NationIntelMerchantWeightsConfig = {
      ...weightDraft,
      [key]: safeVal,
    };
    setWeightDraft(nextDraft);
    commitConfig({
      ...cfg,
      intelMerchant: {
        ...merchantCfg,
        weights: nextDraft,
      },
    });
  };

  const updateDuration = (
    key: keyof NationIntelMerchantDurationConfig,
    val: number | null
  ) => {
    const safeVal = Math.max(
      0,
      Math.min(MAX_ADMIN_COUNT, Math.floor(val ?? 0))
    );
    updateMerchant({
      durationDays: {
        ...merchantCfg.durationDays,
        [key]: safeVal,
      },
    });
  };

  const updateSummon = (patch: Partial<NationIntelMerchantSummonConfig>) => {
    updateMerchant({
      summon: {
        ...merchantCfg.summon,
        ...patch,
      },
    });
  };

  const resetSection = () => {
    const def = cloneDefaultIntelMerchant();
    setWeightDraft({ ...def.weights });
    commitConfig(
      {
        ...cfg,
        intelMerchant: def,
      },
      t('admin.intelMerchant.resetDone')
    );
  };

  const liveExamples = useMemo(() => {
    const rawBonus = heldBases * merchantCfg.bonusPerHeldBasePct;
    const cappedBonus = Math.min(merchantCfg.bonusCapPct, rawBonus);
    const totalChance = Math.min(
      100,
      Math.round((merchantCfg.appearChancePctPerDay + cappedBonus) * 100) / 100
    );

    const rawShift = heldBases * merchantCfg.shiftPerHeldBasePts;
    const effectiveShift = Math.min(
      merchantCfg.shiftCapPts,
      Math.round(rawShift * 100) / 100
    );

    const l2Cr = Math.round(merchantCfg.basePriceCr);
    const l2Wp = Math.round(merchantCfg.basePriceWp);
    const l3Cr = Math.round(merchantCfg.basePriceCr * merchantCfg.multL3);
    const l3Wp = Math.round(merchantCfg.basePriceWp * merchantCfg.multL3);
    const leaderCr = Math.round(
      merchantCfg.basePriceCr * merchantCfg.multLeader
    );
    const leaderWp = Math.round(
      merchantCfg.basePriceWp * merchantCfg.multLeader
    );

    const weightsSum =
      weightDraft.l2 + weightDraft.l3 + weightDraft.leader;

    return {
      appearLine: t('admin.intelMerchant.appearEx', {
        bases: heldBases,
        base: formatDecimal(merchantCfg.appearChancePctPerDay, lang),
        perBase: formatDecimal(merchantCfg.bonusPerHeldBasePct, lang),
        total: formatDecimal(totalChance, lang),
        cap: formatDecimal(merchantCfg.bonusCapPct, lang),
      }),
      stayLine: t('admin.intelMerchant.stayEx', {
        stay: merchantCfg.stayDays,
        minAfter: merchantCfg.minStayAfterBattleDays,
        pause: merchantCfg.pauseDays,
      }),
      itemsLine: t('admin.intelMerchant.itemsEx', {
        min: merchantCfg.itemsMin,
        max: merchantCfg.itemsMax,
      }),
      peakLine: t('admin.intelMerchant.peakEx', {
        chance: formatDecimal(merchantCfg.peakChancePct, lang),
        extraMin: merchantCfg.peakExtraMin,
        extraMax: merchantCfg.peakExtraMax,
        peakTotal: merchantCfg.itemsMax + merchantCfg.peakExtraMax,
      }),
      maxHopsLine: t('admin.intelMerchant.maxHopsEx', {
        hops: merchantCfg.maxHops,
      }),
      weightsSum,
      weightsWarn: weightsSum !== 100,
      weightsSumLine:
        weightsSum === 100
          ? t('admin.intelMerchant.weightsSumOk', { sum: weightsSum })
          : t('admin.intelMerchant.weightsSumWarn', { sum: weightsSum }),
      durationLine: t('admin.intelMerchant.durationEx', {
        d2: merchantCfg.durationDays.l2,
        d3: merchantCfg.durationDays.l3,
        dLeader: merchantCfg.durationDays.leader,
      }),
      shiftLine: t('admin.intelMerchant.shiftEx', {
        bases: heldBases,
        shift: formatDecimal(effectiveShift, lang),
        cap: formatDecimal(merchantCfg.shiftCapPts, lang),
      }),
      priceL2: t('admin.intelMerchant.priceRowL2', {
        cr: formatThousands(l2Cr),
        wp: formatThousands(l2Wp),
      }),
      priceL3: t('admin.intelMerchant.priceRowL3', {
        cr: formatThousands(l3Cr),
        wp: formatThousands(l3Wp),
      }),
      priceLeader: t('admin.intelMerchant.priceRowLeader', {
        cr: formatThousands(leaderCr),
        wp: formatThousands(leaderWp),
      }),
      summonLine: merchantCfg.summon.enabled
        ? t('admin.intelMerchant.summonEx', {
            months: merchantCfg.summon.cooldownMonths,
            minItems: merchantCfg.summon.minItems,
          })
        : t('admin.intelMerchant.summonOffEx'),
    };
  }, [heldBases, lang, merchantCfg, t, weightDraft]);

  return (
    <div
      data-testid="admin-nation-intel-merchant-block"
      className="space-y-4 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">
          {t('admin.nationSection.intelMerchant.desc')}
        </span>
        <button
          type="button"
          data-testid="admin-intel-merchant-reset"
          onClick={resetSection}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-medium text-slate-200 cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t('admin.nation.resetBtn')}
        </button>
      </div>

      {/* (a) Xuất hiện */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-3 min-w-0">
        <div className="text-xs font-semibold text-cyan-200">
          {t('admin.intelMerchant.group.appear')}
        </div>

        {/* Spawn chance fields */}
        <div className="space-y-2 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.appearChancePctPerDay')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-appearChancePctPerDay"
                text={t('admin.hint.intelMerchant.appearChancePctPerDay')}
              />
              <DecimalNumberInput
                testId="admin-intel-merchant-appearChancePctPerDay"
                value={merchantCfg.appearChancePctPerDay}
                max={MAX_PERCENT}
                onChange={(v) => updateMerchant({ appearChancePctPerDay: v })}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.bonusPerHeldBasePct')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-bonusPerHeldBasePct"
                text={t('admin.hint.intelMerchant.bonusPerHeldBasePct')}
              />
              <DecimalNumberInput
                testId="admin-intel-merchant-bonusPerHeldBasePct"
                value={merchantCfg.bonusPerHeldBasePct}
                max={MAX_PERCENT}
                onChange={(v) => updateMerchant({ bonusPerHeldBasePct: v })}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.bonusCapPct')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-bonusCapPct"
                text={t('admin.hint.intelMerchant.bonusCapPct')}
              />
              <DecimalNumberInput
                testId="admin-intel-merchant-bonusCapPct"
                value={merchantCfg.bonusCapPct}
                max={MAX_PERCENT}
                onChange={(v) => updateMerchant({ bonusCapPct: v })}
              />
            </div>
          </div>
          <p
            data-testid="admin-intel-merchant-appear-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {liveExamples.appearLine}
          </p>
        </div>

        {/* Stay / pause / after-battle days */}
        <div className="space-y-2 min-w-0 pt-2 border-t border-slate-800/80">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.stayDays')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-stayDays"
                text={t('admin.hint.intelMerchant.stayDays')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-stayDays"
                value={merchantCfg.stayDays}
                max={MAX_ADMIN_COUNT}
                onChange={(v) => updateMerchant({ stayDays: v ?? 0 })}
                className={INPUT_CLS}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.pauseDays')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-pauseDays"
                text={t('admin.hint.intelMerchant.pauseDays')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-pauseDays"
                value={merchantCfg.pauseDays}
                max={MAX_ADMIN_COUNT}
                onChange={(v) => updateMerchant({ pauseDays: v ?? 0 })}
                className={INPUT_CLS}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.minStayAfterBattleDays')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-minStayAfterBattleDays"
                text={t('admin.hint.intelMerchant.minStayAfterBattleDays')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-minStayAfterBattleDays"
                value={merchantCfg.minStayAfterBattleDays}
                max={MAX_ADMIN_COUNT}
                onChange={(v) =>
                  updateMerchant({ minStayAfterBattleDays: v ?? 0 })
                }
                className={INPUT_CLS}
              />
            </div>
          </div>
          <p
            data-testid="admin-intel-merchant-stay-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {liveExamples.stayLine}
          </p>
        </div>

        {/* Items min / max + maxHops */}
        <div className="space-y-2 min-w-0 pt-2 border-t border-slate-800/80">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.itemsMin')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-itemsMin"
                text={t('admin.hint.intelMerchant.itemsMin')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-itemsMin"
                value={merchantCfg.itemsMin}
                max={MAX_ADMIN_COUNT}
                onChange={(v) => updateMerchant({ itemsMin: v ?? 0 })}
                className={INPUT_CLS}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.itemsMax')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-itemsMax"
                text={t('admin.hint.intelMerchant.itemsMax')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-itemsMax"
                value={merchantCfg.itemsMax}
                max={MAX_ADMIN_COUNT}
                onChange={(v) => updateMerchant({ itemsMax: v ?? 0 })}
                className={INPUT_CLS}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.maxHops')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-maxHops"
                text={t('admin.hint.intelMerchant.maxHops')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-maxHops"
                value={merchantCfg.maxHops}
                max={MAX_ADMIN_COUNT}
                onChange={(v) => updateMerchant({ maxHops: v ?? 0 })}
                className={INPUT_CLS}
              />
            </div>
          </div>
          <p
            data-testid="admin-intel-merchant-items-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {liveExamples.itemsLine}
          </p>
          <p
            data-testid="admin-intel-merchant-maxHops-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {liveExamples.maxHopsLine}
          </p>
        </div>

        {/* Peak visit fields */}
        <div className="space-y-2 min-w-0 pt-2 border-t border-slate-800/80">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 min-w-0">
            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.peakChancePct')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-peakChancePct"
                text={t('admin.hint.intelMerchant.peakChancePct')}
              />
              <DecimalNumberInput
                testId="admin-intel-merchant-peakChancePct"
                value={merchantCfg.peakChancePct}
                max={MAX_PERCENT}
                onChange={(v) => updateMerchant({ peakChancePct: v })}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.peakExtraMin')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-peakExtraMin"
                text={t('admin.hint.intelMerchant.peakExtraMin')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-peakExtraMin"
                value={merchantCfg.peakExtraMin}
                max={MAX_ADMIN_COUNT}
                onChange={(v) => updateMerchant({ peakExtraMin: v ?? 0 })}
                className={INPUT_CLS}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.peakExtraMax')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-peakExtraMax"
                text={t('admin.hint.intelMerchant.peakExtraMax')}
              />
              <NumberTextInput
                data-testid="admin-intel-merchant-peakExtraMax"
                value={merchantCfg.peakExtraMax}
                max={MAX_ADMIN_COUNT}
                onChange={(v) => updateMerchant({ peakExtraMax: v ?? 0 })}
                className={INPUT_CLS}
              />
            </div>
          </div>
          <p
            data-testid="admin-intel-merchant-peak-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {liveExamples.peakLine}
          </p>
        </div>
      </div>

      {/* (b) Loại tin */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-3 min-w-0">
        <div className="text-xs font-semibold text-cyan-200">
          {t('admin.intelMerchant.group.types')}
        </div>
        <AdminFieldHint
          testId="admin-hint-intelMerchant-table"
          text={t('admin.hint.intelMerchant.table')}
        />

        <div className="overflow-x-auto max-w-full rounded border border-slate-800">
          <table className="w-full min-w-[320px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900/90 text-[11px] text-slate-300 border-b border-slate-800">
                <th className="py-1.5 px-2 font-medium">
                  {t('admin.intelMerchant.colType')}
                </th>
                <th className="py-1.5 px-2 font-medium">
                  {t('admin.intelMerchant.colWeight')}
                </th>
                <th className="py-1.5 px-2 font-medium">
                  {t('admin.intelMerchant.colDuration')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {(
                [
                  { key: 'l2', label: t('admin.intelMerchant.typeL2') },
                  { key: 'l3', label: t('admin.intelMerchant.typeL3') },
                  {
                    key: 'leader',
                    label: t('admin.intelMerchant.typeLeader'),
                  },
                ] as const
              ).map(({ key, label }) => (
                <tr key={key}>
                  <td className="py-1.5 px-2 text-slate-200 font-medium whitespace-nowrap">
                    {label}
                  </td>
                  <td className="py-1.5 px-2 w-28">
                    <NumberTextInput
                      data-testid={`admin-intel-merchant-weight-${key}`}
                      aria-label={`${label} ${t('admin.intelMerchant.colWeight')}`}
                      value={weightDraft[key]}
                      max={MAX_PERCENT}
                      onChange={(v) => updateWeight(key, v)}
                      className={INPUT_CLS}
                    />
                  </td>
                  <td className="py-1.5 px-2 w-28">
                    <NumberTextInput
                      data-testid={`admin-intel-merchant-duration-${key}`}
                      aria-label={`${label} ${t('admin.intelMerchant.colDuration')}`}
                      value={merchantCfg.durationDays[key]}
                      max={MAX_ADMIN_COUNT}
                      onChange={(v) => updateDuration(key, v)}
                      className={INPUT_CLS}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p
          data-testid="admin-intel-merchant-weights-sum"
          data-warning={liveExamples.weightsWarn ? 'true' : 'false'}
          className={
            liveExamples.weightsWarn
              ? 'text-[11px] font-mono-nums text-amber-300 bg-amber-950/30 border border-amber-500/40 rounded px-2 py-1 break-words'
              : 'text-[11px] font-mono-nums text-emerald-300 break-words'
          }
        >
          {liveExamples.weightsSumLine}
        </p>

        <p
          data-testid="admin-intel-merchant-duration-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {liveExamples.durationLine}
        </p>

        <div className="space-y-2 min-w-0 pt-2 border-t border-slate-800/80">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.shiftPerHeldBasePts')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-shiftPerHeldBasePts"
                text={t('admin.hint.intelMerchant.shiftPerHeldBasePts')}
              />
              <DecimalNumberInput
                testId="admin-intel-merchant-shiftPerHeldBasePts"
                value={merchantCfg.shiftPerHeldBasePts}
                max={MAX_PERCENT}
                onChange={(v) => updateMerchant({ shiftPerHeldBasePts: v })}
              />
            </div>

            <div className="space-y-1 min-w-0">
              <label className="block text-[11px] font-medium text-slate-300">
                {t('admin.intelMerchant.shiftCapPts')}
              </label>
              <AdminFieldHint
                testId="admin-hint-intelMerchant-shiftCapPts"
                text={t('admin.hint.intelMerchant.shiftCapPts')}
              />
              <DecimalNumberInput
                testId="admin-intel-merchant-shiftCapPts"
                value={merchantCfg.shiftCapPts}
                max={MAX_PERCENT}
                onChange={(v) => updateMerchant({ shiftCapPts: v })}
              />
            </div>
          </div>
          <p
            data-testid="admin-intel-merchant-shift-ex"
            className="text-[11px] font-mono-nums text-emerald-300 break-words"
          >
            {liveExamples.shiftLine}
          </p>
        </div>
      </div>

      {/* (c) Giá */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-3 min-w-0">
        <div className="text-xs font-semibold text-cyan-200">
          {t('admin.intelMerchant.group.price')}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.intelMerchant.basePriceCr')}
            </label>
            <AdminFieldHint
              testId="admin-hint-intelMerchant-basePriceCr"
              text={t('admin.hint.intelMerchant.basePriceCr')}
            />
            <NumberTextInput
              data-testid="admin-intel-merchant-basePriceCr"
              value={merchantCfg.basePriceCr}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateMerchant({ basePriceCr: v ?? 0 })}
              className={INPUT_CLS}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.intelMerchant.basePriceWp')}
            </label>
            <AdminFieldHint
              testId="admin-hint-intelMerchant-basePriceWp"
              text={t('admin.hint.intelMerchant.basePriceWp')}
            />
            <NumberTextInput
              data-testid="admin-intel-merchant-basePriceWp"
              value={merchantCfg.basePriceWp}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateMerchant({ basePriceWp: v ?? 0 })}
              className={INPUT_CLS}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.intelMerchant.multL3')}
            </label>
            <AdminFieldHint
              testId="admin-hint-intelMerchant-multL3"
              text={t('admin.hint.intelMerchant.multL3')}
            />
            <DecimalNumberInput
              testId="admin-intel-merchant-multL3"
              value={merchantCfg.multL3}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateMerchant({ multL3: v })}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.intelMerchant.multLeader')}
            </label>
            <AdminFieldHint
              testId="admin-hint-intelMerchant-multLeader"
              text={t('admin.hint.intelMerchant.multLeader')}
            />
            <DecimalNumberInput
              testId="admin-intel-merchant-multLeader"
              value={merchantCfg.multLeader}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateMerchant({ multLeader: v })}
            />
          </div>
        </div>

        <div className="space-y-1 pt-1 border-t border-slate-800/80 text-[11px] font-mono-nums text-emerald-300">
          <div data-testid="admin-intel-merchant-price-l2" className="break-words">
            {liveExamples.priceL2}
          </div>
          <div data-testid="admin-intel-merchant-price-l3" className="break-words">
            {liveExamples.priceL3}
          </div>
          <div
            data-testid="admin-intel-merchant-price-leader"
            className="break-words"
          >
            {liveExamples.priceLeader}
          </div>
        </div>
      </div>

      {/* (d) Triệu tập */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-3 min-w-0">
        <div className="text-xs font-semibold text-cyan-200">
          {t('admin.intelMerchant.group.summon')}
        </div>

        <label className="p-2 rounded border border-slate-800 bg-slate-900/50 flex items-start justify-between gap-2.5 cursor-pointer min-w-0">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-100 leading-snug">
              {t('admin.intelMerchant.summon.enabled')}
            </div>
            <div className="text-[11px] text-slate-400 leading-snug">
              {t('admin.hint.intelMerchant.summon.enabled')}
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="admin-intel-merchant-summon-enabled"
            checked={merchantCfg.summon.enabled}
            onChange={(e) => updateSummon({ enabled: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-emerald-400 cursor-pointer shrink-0"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.intelMerchant.summon.cooldownMonths')}
            </label>
            <AdminFieldHint
              testId="admin-hint-intelMerchant-summon-cooldownMonths"
              text={t('admin.hint.intelMerchant.summon.cooldownMonths')}
            />
            <NumberTextInput
              data-testid="admin-intel-merchant-summon-cooldownMonths"
              value={merchantCfg.summon.cooldownMonths}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateSummon({ cooldownMonths: v ?? 0 })}
              className={INPUT_CLS}
            />
          </div>

          <div className="space-y-1 min-w-0">
            <label className="block text-[11px] font-medium text-slate-300">
              {t('admin.intelMerchant.summon.minItems')}
            </label>
            <AdminFieldHint
              testId="admin-hint-intelMerchant-summon-minItems"
              text={t('admin.hint.intelMerchant.summon.minItems')}
            />
            <NumberTextInput
              data-testid="admin-intel-merchant-summon-minItems"
              value={merchantCfg.summon.minItems}
              max={MAX_ADMIN_COUNT}
              onChange={(v) => updateSummon({ minItems: v ?? 0 })}
              className={INPUT_CLS}
            />
          </div>
        </div>

        <p
          data-testid="admin-intel-merchant-summon-ex"
          className="text-[11px] font-mono-nums text-emerald-300 break-words"
        >
          {liveExamples.summonLine}
        </p>
      </div>

      {/* Events note */}
      <p
        data-testid="admin-intel-merchant-events-note"
        className="text-[11px] text-slate-400 italic break-words"
      >
        {t('admin.intelMerchant.eventsNote')}
      </p>
    </div>
  );
}
