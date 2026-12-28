import { useMemo } from 'react';
import { getEnemyIntelLevel } from '../../engine/enemyFaction';
import {
  computeGearMarketUnitPrice,
  getBaseGearWarehouseStatus,
} from '../../engine/gearMarket';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import { useCommandReadOnly } from '../command/CommandReadOnlyContext';

export interface BaseGearWarehouseSectionProps {
  sectorId: string;
  hideHeader?: boolean;
  compact?: boolean;
}

export function BaseGearWarehouseSection({
  sectorId,
  hideHeader = false,
  compact = false,
}: BaseGearWarehouseSectionProps) {
  const { lang, t } = useI18n();
  const { readOnly } = useCommandReadOnly();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setBaseGearMarketAutoFlag = useGameStore(
    (s) => s.setBaseGearMarketAutoFlag
  );

  const baseState = pilot.baseStates?.[sectorId];
  const faction = baseState?.faction ?? 'neutral';
  const isAllied = faction === 'allied';
  const life = baseState?.life;

  const wh = useMemo(
    () => getBaseGearWarehouseStatus(pilot, sectorId, adminConfig),
    [pilot, sectorId, adminConfig]
  );

  const intelLevel = useMemo(
    () => (isAllied ? 3 : getEnemyIntelLevel(pilot, sectorId)),
    [isAllied, pilot, sectorId]
  );

  const sampleLevel = useMemo(() => {
    if (wh.buckets.length > 0) {
      return wh.buckets[wh.buckets.length - 1].level;
    }
    return 1;
  }, [wh.buckets]);

  const currentPriceInfo = useMemo(
    () => computeGearMarketUnitPrice(pilot, sectorId, sampleLevel, adminConfig),
    [pilot, sectorId, sampleLevel, adminConfig]
  );

  const titleText = t('gearMarket.base.title', {
    used: wh.used.toLocaleString(locale),
    cap: wh.capacity.toLocaleString(locale),
  });

  // Enemy / non-allied view: strictly gated by intel level, NEVER renders controls
  if (!isAllied) {
    if (intelLevel <= 0) {
      return (
        <div
          data-testid="base-gear-warehouse-enemy-hidden"
          className={`rounded-lg border border-slate-800 bg-slate-950/70 ${
            compact ? 'p-2.5' : 'p-3'
          } text-xs text-slate-400 break-words min-w-0`}
        >
          {t('gearMarket.base.enemyIntelHidden')}
        </div>
      );
    }

    if (intelLevel === 1) {
      const approxUsed = Math.round(wh.used / 5) * 5;
      return (
        <div
          data-testid="base-gear-warehouse-enemy-lv1"
          className={`rounded-lg border border-slate-800 bg-slate-950/70 ${
            compact ? 'p-2.5' : 'p-3'
          } space-y-1 text-xs text-slate-200 min-w-0`}
        >
          {!hideHeader && (
            <div className="font-bold text-slate-100">{titleText}</div>
          )}
          <div className="font-mono-nums">
            {t('gearMarket.base.enemyEstimate', {
              used: approxUsed.toLocaleString(locale),
              cap: wh.capacity.toLocaleString(locale),
            })}
          </div>
        </div>
      );
    }

    return (
      <div
        data-testid="base-gear-warehouse-enemy-lv2"
        className={`rounded-lg border border-slate-800 bg-slate-950/70 ${
          compact ? 'p-2.5' : 'p-3'
        } space-y-2 text-xs text-slate-200 min-w-0`}
      >
        {!hideHeader && (
          <div className="font-bold text-slate-100">{titleText}</div>
        )}
        {wh.buckets.length === 0 ? (
          <p className="text-slate-400">{t('gearMarket.base.empty')}</p>
        ) : (
          <ul className="space-y-1 font-mono-nums">
            {wh.buckets.map((b) => {
              const pct =
                wh.used > 0 ? Math.round((b.total / wh.used) * 100) : 0;
              return (
                <li key={b.level} className="text-slate-200 break-words">
                  {t('gearMarket.base.levelLine', {
                    level: b.level,
                    count: b.total.toLocaleString(locale),
                    pct,
                  })}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  // Allied base full view
  const lastProd = life?.lastGearMonth;

  return (
    <div
      data-testid="base-gear-warehouse"
      className="space-y-3 text-xs sm:text-sm text-slate-100 min-w-0 max-w-full"
    >
      {!hideHeader && (
        <div
          data-testid="base-gear-warehouse-title"
          className="text-sm font-bold text-slate-100"
        >
          {titleText}
        </div>
      )}

      {/* Per-level lines with % */}
      <div className="rounded border border-slate-800 bg-slate-950/70 p-3 space-y-1.5 min-w-0">
        {wh.buckets.length === 0 ? (
          <p className="text-xs text-slate-400">{t('gearMarket.base.empty')}</p>
        ) : (
          <ul
            data-testid="base-gear-warehouse-buckets"
            className="space-y-1 font-mono-nums text-xs"
          >
            {wh.buckets.map((b) => {
              const pct =
                wh.used > 0 ? Math.round((b.total / wh.used) * 100) : 0;
              return (
                <li
                  key={b.level}
                  data-testid={`base-gear-bucket-lv${b.level}`}
                  className="text-slate-200 break-words"
                >
                  {t('gearMarket.base.levelLine', {
                    level: b.level,
                    count: b.total.toLocaleString(locale),
                    pct,
                  })}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* TRẠNG THÁI block */}
      <div
        data-testid="base-gear-warehouse-status"
        className="rounded border border-slate-800 bg-slate-950/70 p-3 space-y-1.5 text-xs min-w-0"
      >
        <div className="font-bold uppercase tracking-wider text-slate-400">
          {t('gearMarket.base.statusTitle')}
        </div>
        <div className="flex items-center justify-between gap-2 font-mono-nums">
          <span className="text-slate-300 font-sans">
            {t('gearMarket.base.reservedLabel')}
          </span>
          <span
            data-testid="base-gear-reserved"
            className="text-slate-100 shrink-0"
          >
            {wh.reservedTotal.toLocaleString(locale)} /{' '}
            {wh.reserveTarget.toLocaleString(locale)} GEAR
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 font-mono-nums">
          <span className="text-slate-300 font-sans">
            {t('gearMarket.base.forSaleLabel')}
          </span>
          <span
            data-testid="base-gear-forsale"
            className="text-slate-100 shrink-0"
          >
            {wh.canSell
              ? `${wh.offeredTotal.toLocaleString(locale)} GEAR`
              : t('gearMarket.base.noMarketNote')}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 font-mono-nums">
          <span className="text-slate-300 font-sans">
            {t('gearMarket.base.currentPriceLabel')}
          </span>
          <span
            data-testid="base-gear-price"
            className="text-amber-300 font-semibold shrink-0"
          >
            {currentPriceInfo.unitPriceCr.toLocaleString(locale)} CR
          </span>
        </div>
      </div>

      {/* Production line */}
      {lastProd && (
        <p
          data-testid="base-gear-production-line"
          className="text-xs text-slate-300 font-mono-nums break-words"
        >
          {t('gearMarket.base.productionLine', {
            made: lastProd.made,
            garrison: lastProd.toGarrison,
            sold: lastProd.sold,
          })}
        </p>
      )}

      {/* Auto trade switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/70 px-3 py-2 min-w-0">
        <span className="text-xs font-semibold text-slate-200 break-words">
          {t('gearMarket.base.autoSwitch')}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={wh.autoTrade}
          data-testid="base-gear-auto-switch"
          disabled={readOnly}
          onClick={() => setBaseGearMarketAutoFlag(sectorId, !wh.autoTrade)}
          className={`min-h-[44px] px-3.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-45 ${
            wh.autoTrade
              ? 'border-emerald-500/70 bg-emerald-500/20 text-emerald-100'
              : 'border-slate-700 bg-slate-950 text-slate-300'
          }`}
        >
          {wh.autoTrade ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}
