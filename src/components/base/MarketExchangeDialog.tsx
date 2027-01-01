import { BtnIcon } from '../BtnIcon';
import { useEffect, useMemo, useState } from 'react';
import {
  exchangeAtMarket,
  type MarketAsset,
  type MarketExchangeReason,
} from '../../engine/nanoMaterial';
import { getSectorName, useI18n } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  BaseLifeState,
  PilotAccount,
  SectorDefinition,
} from '../../types/game';

const MARKET_ASSETS: readonly MarketAsset[] = ['nm', 'cr', 'wp'];

const ASSET_SHORT: Record<MarketAsset, string> = {
  nm: 'NM',
  cr: 'CR',
  wp: 'WP',
};

function getAssetStock(life: BaseLifeState, asset: MarketAsset): number {
  if (asset === 'nm') return Math.max(0, Math.floor(life.nmStock ?? 0));
  if (asset === 'cr') return Math.max(0, Math.floor(life.fund ?? 0));
  return Math.max(0, Math.floor(life.fundWp ?? 0));
}

function getReasonKey(reason: MarketExchangeReason): TranslationKey {
  switch (reason) {
    case 'switch_off':
      return 'marketExchange.err.switch_off';
    case 'invalid_asset':
      return 'marketExchange.err.invalid_asset';
    case 'same_asset':
      return 'marketExchange.err.same_asset';
    case 'invalid_amount':
      return 'marketExchange.err.invalid_amount';
    case 'base_not_found':
      return 'marketExchange.err.base_not_found';
    case 'neutral_base':
      return 'marketExchange.err.neutral_base';
    case 'invalid_rate':
      return 'marketExchange.err.invalid_rate';
    case 'insufficient_stock':
      return 'marketExchange.err.insufficient_stock';
    case 'cap_exceeded':
      return 'marketExchange.err.cap_exceeded';
    case 'zero_received':
      return 'marketExchange.err.zero_received';
  }
}

export interface MarketExchangeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  sector: SectorDefinition;
  life: BaseLifeState;
  pilot: PilotAccount;
  adminConfig: AdminConfig;
}

export function MarketExchangeDialog({
  isOpen,
  onClose,
  sector,
  life,
  pilot,
  adminConfig,
}: MarketExchangeDialogProps) {
  const { lang, t } = useI18n();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const exchangeBaseMarket = useGameStore((s) => s.exchangeBaseMarket);

  const [fromAsset, setFromAsset] = useState<MarketAsset>('nm');
  const [toAsset, setToAsset] = useState<MarketAsset>('cr');
  const [amountInput, setAmountInput] = useState<string>('10');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const parsedAmount = useMemo(() => {
    const n = Number(amountInput);
    return Number.isFinite(n) ? Math.floor(n) : 0;
  }, [amountInput]);

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const daysPerMonth = Math.max(
    1,
    Math.floor(adminConfig.worldTime?.daysPerMonth ?? 30)
  );
  const month = Math.floor(worldDay / daysPerMonth) + 1;

  // Live preview computed directly by the engine (pure read; zero mutation)
  const preview = useMemo(() => {
    if (!isOpen) return null;
    return exchangeAtMarket(
      pilot,
      sector.id,
      fromAsset,
      toAsset,
      parsedAmount,
      'chi_huy',
      adminConfig,
      {
        worldDay,
        month,
        baseType: sector.baseType,
      }
    );
  }, [isOpen, pilot, sector.id, sector.baseType, fromAsset, toAsset, parsedAmount, adminConfig, worldDay, month]);

  if (!isOpen) return null;

  const fromStock = getAssetStock(life, fromAsset);

  const handleFromChange = (next: MarketAsset) => {
    setFromAsset(next);
    if (next === toAsset) {
      const alt = MARKET_ASSETS.find((a) => a !== next) ?? 'cr';
      setToAsset(alt);
    }
    setFeedback(null);
  };

  const handleToChange = (next: MarketAsset) => {
    setToAsset(next);
    if (next === fromAsset) {
      const alt = MARKET_ASSETS.find((a) => a !== next) ?? 'nm';
      setFromAsset(alt);
    }
    setFeedback(null);
  };

  const handleQuickPct = (pct: number) => {
    const val = Math.floor((fromStock * pct) / 100);
    setAmountInput(String(Math.max(0, val)));
    setFeedback(null);
  };

  const handleConfirm = () => {
    if (!preview || !preview.ok) return;
    const res = exchangeBaseMarket(sector.id, fromAsset, toAsset, parsedAmount);
    if (res.ok) {
      setFeedback(
        t('marketExchange.success', {
          spent: res.spent.toLocaleString(locale),
          from: ASSET_SHORT[fromAsset],
          received: res.received.toLocaleString(locale),
          to: ASSET_SHORT[toAsset],
          fee: res.fee.toLocaleString(locale),
        })
      );
    } else {
      setFeedback(t(getReasonKey(res.reason)));
    }
  };

  return (
    <div
      data-testid="market-exchange-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="market-exchange-title"
      className="fixed inset-0 z-[80] bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-x-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="market-exchange-dialog"
        className="w-full sm:w-[min(460px,95vw)] max-h-[92vh] overflow-y-auto rounded-t-xl sm:rounded-lg border border-slate-700 bg-[#0E1521] text-slate-100 p-4 space-y-3 min-w-0"
      >
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 space-y-0.5">
            <h3
              id="market-exchange-title"
              className="text-sm sm:text-base font-bold text-slate-100 break-words"
            >
              {t('marketExchange.title', { base: getSectorName(lang, sector.id) })}
            </h3>
            <p className="text-xs text-slate-400 break-words">
              {t('marketExchange.subtitle')}
            </p>
          </div>
          <button data-tone="quiet"
            type="button"
            data-testid="market-exchange-close-btn"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 shrink-0 cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('marketExchange.close')}
          </button>
        </div>

        <div className="rounded border border-slate-800 bg-[#090E18] px-3 py-2 space-y-1">
          <p className="text-xs text-slate-400">{t('marketExchange.balances')}</p>
          <p
            data-testid="market-exchange-balances"
            className="text-xs font-mono-nums text-slate-200 break-words"
          >
            NM: {getAssetStock(life, 'nm').toLocaleString(locale)} · CR:{' '}
            {getAssetStock(life, 'cr').toLocaleString(locale)} · WP:{' '}
            {getAssetStock(life, 'wp').toLocaleString(locale)}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
          <label className="space-y-1 min-w-0 block">
            <span className="text-xs text-slate-300">{t('marketExchange.from')}</span>
            <select
              data-testid="market-exchange-from"
              value={fromAsset}
              onChange={(e) => handleFromChange(e.target.value as MarketAsset)}
              className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100"
            >
              {MARKET_ASSETS.map((a) => (
                <option key={a} value={a}>
                  {t(`marketExchange.asset.${a}` as TranslationKey)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 min-w-0 block">
            <span className="text-xs text-slate-300">{t('marketExchange.to')}</span>
            <select
              data-testid="market-exchange-to"
              value={toAsset}
              onChange={(e) => handleToChange(e.target.value as MarketAsset)}
              className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-100"
            >
              {MARKET_ASSETS.map((a) => (
                <option key={a} value={a}>
                  {t(`marketExchange.asset.${a}` as TranslationKey)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="space-y-1.5 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-xs text-slate-300">{t('marketExchange.amount')}</span>
            <input
              type="number"
              min={0}
              step={1}
              data-testid="market-exchange-amount"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setFeedback(null);
              }}
              className="w-full min-h-[44px] rounded border border-slate-700 bg-slate-900 px-3 text-sm font-mono-nums text-slate-100"
            />
          </label>

          <div className="flex flex-wrap gap-1.5">
            {[25, 50, 100].map((pct) => (
              <button
                key={pct}
                type="button"
                data-testid={`market-exchange-quick-${pct}`}
                onClick={() => handleQuickPct(pct)}
                className="min-h-[44px] px-3 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
              >
                {pct === 100 ? t('marketExchange.quick.max') : `${pct}%`}
              </button>
            ))}
          </div>
        </div>

        <div
          data-testid="market-exchange-preview"
          className="rounded border border-slate-700 bg-[#090E18] px-3 py-2.5 text-xs font-mono-nums text-slate-100 break-words"
        >
          {preview?.ok ? (
            <span>
              {t('marketExchange.preview', {
                received: preview.received.toLocaleString(locale),
                asset: ASSET_SHORT[toAsset],
                fee: preview.fee.toLocaleString(locale),
              })}
            </span>
          ) : (
            <span className="text-amber-300">
              {t(getReasonKey(preview?.reason ?? 'invalid_amount'))}
            </span>
          )}
        </div>

        {feedback && (
          <p
            data-testid="market-exchange-feedback"
            className="text-xs text-slate-200 rounded border border-slate-800 bg-slate-900/70 px-3 py-2 break-words"
          >
            {feedback}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button data-tone="ok"
            type="button"
            data-testid="market-exchange-confirm-btn"
            disabled={!preview?.ok}
            onClick={handleConfirm}
            className="flex-1 min-h-[44px] px-4 rounded border border-teal-500/60 bg-teal-500/20 hover:bg-teal-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-teal-100 cursor-pointer"
          ><BtnIcon n="ok" />
            {t('marketExchange.confirm')}
          </button>
          <button data-tone="quiet"
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('marketExchange.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
