import { useState } from 'react';
import { Gift, RotateCcw } from 'lucide-react';
import {
  cloneRookieBoostConfig,
  DEFAULT_ROOKIE_BOOST_CONFIG,
  getPremiumStockView,
  ROOKIE_BOOST_CARD_ID,
  ROOKIE_BOOST_MAX_AMOUNT,
  sanitizeRookieBoostConfig,
} from '../../engine/rookieBoost';
import { getWorldLevelView } from '../../engine/worldLevel';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type {
  AdminConfig,
  RookieBoostConfig,
  RookieBoostShopConfig,
} from '../../types/game';
import { formatThousands } from '../../utils/numberInput';
import { NumberTextInput } from '../NumberTextInput';
import { AdminFieldHint } from './AdminFieldHint';

export interface RookieBoostAdminBlockProps {
  adminConfig: AdminConfig;
  adminUpdateConfig: (patch: Partial<AdminConfig>) => void;
  onFlash?: (msg: string) => void;
}

export function RookieBoostAdminBlock({
  adminConfig,
  adminUpdateConfig,
  onFlash,
}: RookieBoostAdminBlockProps) {
  const { lang, t } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminGrantRookieBoostCards = useGameStore(
    (s) => s.adminGrantRookieBoostCards
  );
  const [grantQty, setGrantQty] = useState<number | null>(1);

  const cfg = sanitizeRookieBoostConfig(adminConfig.rookieBoost);
  const worldView = getWorldLevelView(pilot, adminConfig);
  const stockView = getPremiumStockView(pilot, adminConfig);
  const ownedCards = Math.max(
    0,
    Math.floor(pilot.cards?.[ROOKIE_BOOST_CARD_ID] ?? 0)
  );

  const patchCfg = (patch: Partial<RookieBoostConfig>) => {
    adminUpdateConfig({
      rookieBoost: sanitizeRookieBoostConfig({
        ...cfg,
        ...patch,
      }),
    });
  };

  const patchShop = (patch: Partial<RookieBoostShopConfig>) => {
    patchCfg({
      shop: {
        ...cfg.shop,
        ...patch,
      },
    });
  };

  const sampleWorld = worldView.active ? worldView.worldValue : 72;
  const sampleTarget = Math.floor((sampleWorld * cfg.pct) / 100);
  const chanceLabel =
    lang === 'vi'
      ? String(cfg.shop.chancePct).replace('.', ',')
      : String(cfg.shop.chancePct);
  const avgRefreshes =
    cfg.shop.chancePct > 0
      ? Math.max(1, Math.round(100 / cfg.shop.chancePct))
      : 0;
  const lowGearSampleCount = 3;
  const thresholdSampleCards = lowGearSampleCount * cfg.giftPerLowGear;

  const handleGrant = () => {
    const qty = Math.max(0, Math.floor(grantQty ?? 0));
    if (qty <= 0) return;
    const res = adminGrantRookieBoostCards(qty);
    if (res.ok) {
      onFlash?.(
        t('admin.rookieBoost.grantDone', {
          count: formatThousands(res.added),
        })
      );
    }
  };

  return (
    <div
      data-testid="admin-rookie-boost-block"
      className="space-y-3 min-w-0"
    >
      {/* Read-only current premium stock + owned cards status line */}
      <div
        data-testid="admin-rookie-boost-stock-line"
        className="px-2.5 py-2 rounded border border-amber-500/35 bg-amber-500/10 text-xs text-amber-100 leading-snug space-y-0.5"
      >
        <div>
          {stockView.present
            ? t('admin.rookieBoost.stockPresentLine', {
                months: formatThousands(stockView.monthsLeft),
                refreshes: formatThousands(stockView.refreshesLeft),
                wp: formatThousands(stockView.priceWp),
                cr: formatThousands(stockView.priceCr),
              })
            : t('admin.rookieBoost.stockEmptyLine')}
        </div>
        <div className="text-[11px] text-amber-200/80">
          {t('admin.rookieBoost.ownedLine', {
            count: formatThousands(ownedCards),
          })}
        </div>
      </div>

      {/* Master switch + Reset */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              role="switch"
              aria-checked={cfg.enabled}
              data-testid="admin-rookie-boost-enabled"
              checked={cfg.enabled}
              onChange={(e) => patchCfg({ enabled: e.target.checked })}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
            <span className="font-semibold">
              {t('admin.rookieBoost.enabled')}
            </span>
          </label>
          <AdminFieldHint text={t('admin.hint.rookieBoost.enabled')} />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {cfg.enabled
              ? t('admin.rookieBoost.enabledExOn', {
                  world: sampleWorld,
                  pct: cfg.pct,
                  target: sampleTarget,
                })
              : t('admin.rookieBoost.enabledExOff')}
          </div>
        </div>

        <button
          type="button"
          data-testid="admin-rookie-boost-reset"
          onClick={() => {
            adminUpdateConfig({
              rookieBoost: cloneRookieBoostConfig(DEFAULT_ROOKIE_BOOST_CONFIG),
            });
            onFlash?.(t('admin.rookieBoost.resetDone'));
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-200 shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t('admin.rookieBoost.resetBtn')}</span>
        </button>
      </div>

      {/* Card upgrade & automatic gifts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.rookieBoost.pct')}
          </span>
          <AdminFieldHint text={t('admin.hint.rookieBoost.pct')} />
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            data-testid="admin-rookie-boost-pct"
            value={cfg.pct}
            onChange={(e) =>
              patchCfg({
                pct: e.target.value === '' ? 0 : Number(e.target.value),
              })
            }
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.rookieBoost.pctEx', {
              world: sampleWorld,
              pct: cfg.pct,
              target: sampleTarget,
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.rookieBoost.giftAtWorldLevel')}
          </span>
          <AdminFieldHint text={t('admin.hint.rookieBoost.giftAtWorldLevel')} />
          <NumberTextInput
            value={cfg.giftAtWorldLevel}
            min={0}
            max={ROOKIE_BOOST_MAX_AMOUNT}
            data-testid="admin-rookie-boost-giftAtWorldLevel"
            onChange={(val) => patchCfg({ giftAtWorldLevel: val ?? 0 })}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.rookieBoost.giftAtWorldLevelEx', {
              world: formatThousands(cfg.giftAtWorldLevel),
              target: formatThousands(
                Math.floor((cfg.giftAtWorldLevel * cfg.pct) / 100)
              ),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.rookieBoost.giftPerLowGear')}
          </span>
          <AdminFieldHint text={t('admin.hint.rookieBoost.giftPerLowGear')} />
          <NumberTextInput
            value={cfg.giftPerLowGear}
            min={0}
            max={ROOKIE_BOOST_MAX_AMOUNT}
            data-testid="admin-rookie-boost-giftPerLowGear"
            onChange={(val) => patchCfg({ giftPerLowGear: val ?? 0 })}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.rookieBoost.giftPerLowGearEx', {
              gears: lowGearSampleCount,
              perGear: formatThousands(cfg.giftPerLowGear),
              total: formatThousands(thresholdSampleCards),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.rookieBoost.unlockGiftMinWorldLevel')}
          </span>
          <AdminFieldHint
            text={t('admin.hint.rookieBoost.unlockGiftMinWorldLevel')}
          />
          <NumberTextInput
            value={cfg.unlockGiftMinWorldLevel}
            min={0}
            max={ROOKIE_BOOST_MAX_AMOUNT}
            data-testid="admin-rookie-boost-unlockGiftMinWorldLevel"
            onChange={(val) => patchCfg({ unlockGiftMinWorldLevel: val ?? 0 })}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.rookieBoost.unlockGiftMinWorldLevelEx', {
              world: formatThousands(cfg.unlockGiftMinWorldLevel),
              count: formatThousands(cfg.unlockGiftCount),
            })}
          </div>
        </label>

        <label className="space-y-1 block min-w-0 p-2 rounded border border-slate-800 bg-slate-950/60">
          <span className="text-[11px] text-slate-300 font-medium block">
            {t('admin.rookieBoost.unlockGiftCount')}
          </span>
          <AdminFieldHint text={t('admin.hint.rookieBoost.unlockGiftCount')} />
          <NumberTextInput
            value={cfg.unlockGiftCount}
            min={0}
            max={ROOKIE_BOOST_MAX_AMOUNT}
            data-testid="admin-rookie-boost-unlockGiftCount"
            onChange={(val) => patchCfg({ unlockGiftCount: val ?? 0 })}
            className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {t('admin.rookieBoost.unlockGiftCountEx', {
              count: formatThousands(cfg.unlockGiftCount),
            })}
          </div>
        </label>
      </div>

      {/* WP shop premium stock block */}
      <div className="space-y-2.5 p-2.5 rounded border border-slate-800 bg-slate-950/50 min-w-0">
        <div className="space-y-0.5">
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              role="switch"
              aria-checked={cfg.shop.enabled}
              data-testid="admin-rookie-boost-shop-enabled"
              checked={cfg.shop.enabled}
              onChange={(e) => patchShop({ enabled: e.target.checked })}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
            <span className="font-semibold">
              {t('admin.rookieBoost.shop.enabled')}
            </span>
          </label>
          <AdminFieldHint text={t('admin.hint.rookieBoost.shop.enabled')} />
          <div className="text-[11px] text-amber-300/90 leading-snug">
            {cfg.shop.enabled
              ? t('admin.rookieBoost.shop.enabledExOn', {
                  wp: formatThousands(cfg.shop.priceWp),
                  cr: formatThousands(cfg.shop.priceCr),
                })
              : t('admin.rookieBoost.shop.enabledExOff')}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 min-w-0">
          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.rookieBoost.shop.chancePct')}
            </span>
            <AdminFieldHint text={t('admin.hint.rookieBoost.shop.chancePct')} />
            <input
              type="number"
              min={0}
              max={100}
              step="0.1"
              data-testid="admin-rookie-boost-shop-chancePct"
              value={cfg.shop.chancePct}
              onChange={(e) =>
                patchShop({
                  chancePct: e.target.value === '' ? 0 : Number(e.target.value),
                })
              }
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {cfg.shop.chancePct > 0
                ? t('admin.rookieBoost.shop.chancePctEx', {
                    pct: chanceLabel,
                    avg: formatThousands(avgRefreshes),
                  })
                : t('admin.rookieBoost.shop.chancePctZeroEx')}
            </div>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.rookieBoost.shop.priceWp')}
            </span>
            <AdminFieldHint text={t('admin.hint.rookieBoost.shop.priceWp')} />
            <NumberTextInput
              value={cfg.shop.priceWp}
              min={0}
              max={ROOKIE_BOOST_MAX_AMOUNT}
              data-testid="admin-rookie-boost-shop-priceWp"
              onChange={(val) => patchShop({ priceWp: val ?? 0 })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.rookieBoost.shop.priceWpEx', {
                wp: formatThousands(cfg.shop.priceWp),
                cr: formatThousands(cfg.shop.priceCr),
              })}
            </div>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.rookieBoost.shop.priceCr')}
            </span>
            <AdminFieldHint text={t('admin.hint.rookieBoost.shop.priceCr')} />
            <NumberTextInput
              value={cfg.shop.priceCr}
              min={0}
              max={ROOKIE_BOOST_MAX_AMOUNT}
              data-testid="admin-rookie-boost-shop-priceCr"
              onChange={(val) => patchShop({ priceCr: val ?? 0 })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.rookieBoost.shop.priceCrEx', {
                cr: formatThousands(cfg.shop.priceCr),
                wp: formatThousands(cfg.shop.priceWp),
              })}
            </div>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.rookieBoost.shop.stayMonths')}
            </span>
            <AdminFieldHint
              text={t('admin.hint.rookieBoost.shop.stayMonths')}
            />
            <NumberTextInput
              value={cfg.shop.stayMonths}
              min={0}
              max={ROOKIE_BOOST_MAX_AMOUNT}
              data-testid="admin-rookie-boost-shop-stayMonths"
              onChange={(val) => patchShop({ stayMonths: val ?? 0 })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.rookieBoost.shop.stayEx', {
                months: formatThousands(cfg.shop.stayMonths),
                refreshes: formatThousands(cfg.shop.maxRefreshes),
              })}
            </div>
          </label>

          <label className="space-y-1 block min-w-0">
            <span className="text-[11px] text-slate-300 font-medium block">
              {t('admin.rookieBoost.shop.maxRefreshes')}
            </span>
            <AdminFieldHint
              text={t('admin.hint.rookieBoost.shop.maxRefreshes')}
            />
            <NumberTextInput
              value={cfg.shop.maxRefreshes}
              min={0}
              max={ROOKIE_BOOST_MAX_AMOUNT}
              data-testid="admin-rookie-boost-shop-maxRefreshes"
              onChange={(val) => patchShop({ maxRefreshes: val ?? 0 })}
              className="w-full h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
            />
            <div className="text-[11px] text-amber-300/90 leading-snug">
              {t('admin.rookieBoost.shop.stayEx', {
                months: formatThousands(cfg.shop.stayMonths),
                refreshes: formatThousands(cfg.shop.maxRefreshes),
              })}
            </div>
          </label>
        </div>
      </div>

      {/* Admin grant cards action */}
      <div className="p-2.5 rounded border border-slate-800 bg-slate-950/60 space-y-1.5 min-w-0">
        <div className="text-[11px] text-slate-300 font-medium">
          {t('admin.rookieBoost.grantTitle')}
        </div>
        <AdminFieldHint text={t('admin.hint.rookieBoost.grant')} />
        <div className="flex flex-wrap items-center gap-2">
          <NumberTextInput
            value={grantQty}
            min={1}
            max={ROOKIE_BOOST_MAX_AMOUNT}
            data-testid="admin-rookie-boost-grant-qty"
            onChange={(val) => setGrantQty(val)}
            className="w-32 h-9 px-2 rounded border border-slate-700 bg-slate-900 text-xs font-mono-nums"
          />
          <button
            type="button"
            data-testid="admin-rookie-boost-grant-btn"
            onClick={handleGrant}
            disabled={!grantQty || grantQty <= 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 text-xs font-medium text-amber-100 cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>{t('admin.rookieBoost.grantBtn')}</span>
          </button>
        </div>
        <div className="text-[11px] text-amber-300/90 leading-snug">
          {t('admin.rookieBoost.grantEx', {
            qty: formatThousands(Math.max(0, Math.floor(grantQty ?? 0))),
            after: formatThousands(
              ownedCards + Math.max(0, Math.floor(grantQty ?? 0))
            ),
          })}
        </div>
      </div>
    </div>
  );
}
