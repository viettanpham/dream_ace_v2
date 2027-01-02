import { useState } from 'react';
import { getReinforceAvailability } from '../../engine/baseReinforce';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { NationInboxItem } from '../../types/game';
import { BtnIcon } from '../BtnIcon';

const BTN =
  'min-h-[44px] sm:min-h-[36px] px-3 rounded border text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

/** Answers all reinforcement letters at once: world days can pass faster than one can click. */
export function ReinforceBulkBar({ items }: { items: NationInboxItem[] }) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const baseLife = useGameStore((s) => s.adminConfig?.baseLife);
  const approveAll = useGameStore((s) => s.approveReinforceRequests);
  const setQuota = useGameStore((s) => s.setReinforceQuota);
  const [limitText, setLimitText] = useState('');
  const [result, setResult] = useState<string | null>(null);

  const letters = items.filter((i) => i.kind === 'reinforce_request');
  const quota = pilot.reinforceQuota;
  if (letters.length === 0 && !result && !quota) return null;

  const fmt = (n: number) => n.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US');
  const available = Math.max(
    0,
    ...letters.map((i) => getReinforceAvailability(pilot, i.sectorId ?? '', baseLife).total)
  );
  const limit = Math.floor(Number(limitText));
  const limitOk = limitText.trim() !== '' && Number.isFinite(limit) && limit >= 1;

  const run = (max: number | null) => {
    const res = max === null ? approveAll(null) : setQuota(max);
    setLimitText('');
    setResult(
      t(
        res.skipped > 0
          ? 'baseReinforce.bulk.resultSkipped'
          : 'baseReinforce.bulk.result',
        { gear: fmt(res.sentGear), count: res.approved, skipped: res.skipped }
      )
    );
  };

  return (
    <div
      data-testid="reinforce-bulk-bar"
      className="rounded-lg border border-cyan-500/60 bg-cyan-500/10 p-3.5 space-y-2.5 min-w-0"
    >
      <div className="text-sm font-bold text-cyan-100">
        {t('baseReinforce.bulk.title', { count: letters.length })}
      </div>
      {quota && (
        <div
          data-testid="reinforce-quota-status"
          className="flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-500/60 bg-emerald-500/10 px-3 py-2"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-emerald-100">
              {t('baseReinforce.quota.running', {
                left: fmt(quota.left),
                total: fmt(quota.total),
              })}
            </p>
            <p className="text-xs text-slate-300">{t('baseReinforce.quota.note')}</p>
          </div>
          <button
            type="button"
            data-tone="danger"
            data-testid="reinforce-quota-stop"
            onClick={() => {
              setQuota(null);
              setResult(null);
            }}
            className={`${BTN} border-rose-500/60 bg-rose-500/15 text-rose-100`}
          >
            {t('baseReinforce.quota.stopBtn')}
          </button>
        </div>
      )}
      {(letters.length > 0 || quota) && (
        <>
          {letters.length > 0 && (
            <p className="text-xs text-slate-300">
              {available > 0
                ? t('baseReinforce.bulk.available', { gear: fmt(available) })
                : t('baseReinforce.bulk.none')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-tone="move"
              data-testid="reinforce-bulk-all"
              disabled={available < 1 || letters.length === 0}
              onClick={() => run(null)}
              className={`${BTN} border-emerald-500/60 bg-emerald-500/15 text-emerald-100`}
            >
              <BtnIcon n="move" gap />
              {t('baseReinforce.bulk.allBtn')}
            </button>
            <label className="inline-flex items-center gap-2 text-xs text-slate-200">
              {t('baseReinforce.bulk.limitLabel')}
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                data-testid="reinforce-bulk-limit"
                value={limitText}
                onChange={(e) => setLimitText(e.target.value)}
                className="w-28 min-h-[44px] sm:min-h-[36px] px-2 rounded border border-slate-600 bg-slate-950 text-sm font-mono-nums text-slate-100"
              />
              GEAR
            </label>
            <button
              type="button"
              data-tone="move"
              data-testid="reinforce-bulk-limit-btn"
              disabled={!limitOk}
              onClick={() => run(limit)}
              className={`${BTN} border-sky-500/60 bg-sky-500/15 text-sky-100`}
            >
              <BtnIcon n="move" gap />
              {t('baseReinforce.bulk.limitBtn')}
            </button>
          </div>
        </>
      )}
      {result && (
        <p role="status" data-testid="reinforce-bulk-result" className="text-xs text-emerald-200">
          {result}
        </p>
      )}
    </div>
  );
}
