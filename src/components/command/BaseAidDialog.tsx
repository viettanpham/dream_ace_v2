import { HandCoins, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { sanitizeNationConfig } from '../../engine/nationConfig';
import { useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import { safeGetSectorDisplayName } from './BaseLinkChip';

const MAX_AID_INPUT = 999_999_999;

export interface BaseAidDialogProps {
  sectorId: string;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

function clampAidInput(raw: string): string {
  if (!raw) return '';
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  return String(Math.min(MAX_AID_INPUT, Math.floor(num)));
}

function parseAidAmount(raw: string): number {
  if (!raw.trim()) return 0;
  const num = Math.floor(Number(raw));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(MAX_AID_INPUT, num);
}

export function BaseAidDialog({
  sectorId,
  onClose,
  onSuccess,
}: BaseAidDialogProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const transferNationToBase = useGameStore((s) => s.transferNationToBase);

  const [crRaw, setCrRaw] = useState('');
  const [wpRaw, setWpRaw] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const nationCfg = useMemo(
    () => sanitizeNationConfig(adminConfig?.nation),
    [adminConfig?.nation]
  );

  const baseName = safeGetSectorDisplayName(lang, sectorId);
  const nationCr = Math.max(0, Math.floor(pilot.nationFund ?? 0));
  const nationWp = Math.max(0, Math.floor(pilot.nationWp ?? 0));
  const baseLife = pilot.baseStates?.[sectorId]?.life;
  const baseCr = Math.max(0, Math.floor(baseLife?.fund ?? 0));
  const baseWp = Math.max(0, Math.floor(baseLife?.fundWp ?? 0));

  const maxPct = nationCfg.baseAid?.maxPctOfFund ?? 30;
  const maxCr = Math.floor((nationCr * maxPct) / 100);
  const maxWp = Math.floor((nationWp * maxPct) / 100);

  const sendCr = parseAidAmount(crRaw);
  const sendWp = parseAidAmount(wpRaw);
  const overCap = sendCr > maxCr || sendWp > maxWp;

  const afterNationCr = Math.max(0, nationCr - sendCr);
  const afterNationWp = Math.max(0, nationWp - sendWp);
  const afterBaseCr = baseCr + sendCr;
  const afterBaseWp = baseWp + sendWp;

  const formatReason = (reason?: string): string => {
    if (!reason) return '';
    const key = `command.aidDialog.reason.${reason}` as TranslationKey;
    const translated = t(key, { pct: maxPct });
    return translated === key ? reason : translated;
  };

  const handleSubmit = () => {
    if (overCap) return;
    const res = transferNationToBase(sectorId, sendCr, sendWp);
    if (res.ok) {
      setErrorMsg(null);
      onSuccess?.(
        t('command.bases.aidConfirm', {
          cr: res.sentCr.toLocaleString(locale),
          wp: res.sentWp.toLocaleString(locale),
          base: baseName,
        })
      );
      onClose();
    } else {
      setErrorMsg(formatReason(res.reason ?? 'invalid_amount'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="base-aid-title"
    >
      <div
        data-testid="base-aid-dialog"
        className="w-full sm:w-[min(540px,92vw)] max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-lg border border-slate-700/80 bg-[#0E1521] shadow-2xl overflow-hidden min-w-0"
      >
        <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5 border-b border-slate-800/80 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded border border-sky-500/40 bg-sky-500/10 flex items-center justify-center text-sky-300 shrink-0">
              <HandCoins className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="base-aid-title"
              data-testid="base-aid-title"
              className="font-display text-sm sm:text-base font-bold text-slate-50 truncate"
            >
              {t('command.aidDialog.title', { base: baseName })}
            </h2>
          </div>

          <button
            type="button"
            data-testid="base-aid-close"
            onClick={onClose}
            aria-label={t('command.dialog.close')}
            className="min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto tactical-scroll px-4 py-3 sm:px-5 space-y-3 min-w-0">
          <div className="rounded border border-slate-800 bg-slate-950/60 p-3 space-y-1 text-xs sm:text-sm font-mono-nums min-w-0">
            <div data-testid="base-aid-nation-info" className="text-amber-200 break-words">
              {t('command.aidDialog.nationFundLine', {
                cr: nationCr.toLocaleString(locale),
                wp: nationWp.toLocaleString(locale),
              })}
            </div>
            <div data-testid="base-aid-base-info" className="text-slate-200 break-words">
              {t('command.aidDialog.baseFundLine', {
                cr: baseCr.toLocaleString(locale),
                wp: baseWp.toLocaleString(locale),
              })}
            </div>
            <div data-testid="base-aid-max-info" className="text-sky-300 break-words">
              {t('command.aidDialog.maxLine', {
                pct: maxPct,
                cr: maxCr.toLocaleString(locale),
                wp: maxWp.toLocaleString(locale),
              })}
            </div>
          </div>

          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-col gap-1 min-w-0">
              <label
                htmlFor="base-aid-cr-input"
                className="text-xs font-semibold text-slate-300"
              >
                {t('command.aidDialog.crLabel')}
              </label>
              <div className="flex items-center gap-2 min-w-0">
                <input
                  id="base-aid-cr-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_AID_INPUT}
                  data-testid="base-aid-cr-input"
                  value={crRaw}
                  onChange={(e) => {
                    setCrRaw(clampAidInput(e.target.value));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="0"
                  className="flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-950/80 text-slate-100 font-mono-nums text-sm focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  data-testid="base-aid-max-cr-btn"
                  onClick={() => {
                    setCrRaw(String(Math.min(MAX_AID_INPUT, maxCr)));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('command.aidDialog.maxBtn')}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              <label
                htmlFor="base-aid-wp-input"
                className="text-xs font-semibold text-slate-300"
              >
                {t('command.aidDialog.wpLabel')}
              </label>
              <div className="flex items-center gap-2 min-w-0">
                <input
                  id="base-aid-wp-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_AID_INPUT}
                  data-testid="base-aid-wp-input"
                  value={wpRaw}
                  onChange={(e) => {
                    setWpRaw(clampAidInput(e.target.value));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="0"
                  className="flex-1 min-w-0 min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-700 bg-slate-950/80 text-slate-100 font-mono-nums text-sm focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  data-testid="base-aid-max-wp-btn"
                  onClick={() => {
                    setWpRaw(String(Math.min(MAX_AID_INPUT, maxWp)));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="min-h-[44px] md:min-h-[36px] px-3 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('command.aidDialog.maxBtn')}
                </button>
              </div>
            </div>
          </div>

          <p
            data-testid="base-aid-preview-line"
            className="font-mono-nums text-xs sm:text-sm text-slate-200 break-words rounded border border-slate-800/80 bg-slate-950/40 px-3 py-2"
          >
            {t('command.aidDialog.previewLine', {
              nationCr: afterNationCr.toLocaleString(locale),
              nationWp: afterNationWp.toLocaleString(locale),
              baseCr: afterBaseCr.toLocaleString(locale),
              baseWp: afterBaseWp.toLocaleString(locale),
            })}
          </p>

          {overCap && (
            <p
              data-testid="base-aid-over-cap"
              className="text-xs sm:text-sm text-rose-400 font-semibold break-words"
            >
              {t('command.aidDialog.overCap', { pct: maxPct })}
            </p>
          )}

          {errorMsg && (
            <p
              data-testid="base-aid-error"
              className="text-xs sm:text-sm text-rose-400 font-medium break-words"
            >
              {errorMsg}
            </p>
          )}
        </div>

        <div className="px-4 py-3 sm:px-5 border-t border-slate-800/80 bg-[#0B111C] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            data-testid="base-aid-cancel"
            onClick={onClose}
            className="min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            {t('command.aidDialog.cancelBtn')}
          </button>
          <button
            type="button"
            data-testid="base-aid-submit"
            disabled={overCap}
            onClick={handleSubmit}
            className={
              overCap
                ? 'min-h-[44px] md:min-h-[36px] px-4 rounded border border-slate-700 bg-slate-800/70 text-slate-500 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-not-allowed'
                : 'min-h-[44px] md:min-h-[36px] px-4 rounded border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap'
            }
          >
            {t('command.aidDialog.submitBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
