import { BtnIcon } from '../BtnIcon';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getMapNodeById, getMapNodes } from '../../data/maps';
import {
  computeComboEscortCost,
  getBaseGarrisonGap,
  getEligibleVssEscortFleets,
  getRouteSecuritySteps,
  quoteGearPurchase,
  sanitizeGearMarketConfig,
} from '../../engine/gearMarket';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { GearBuyerKind } from '../../types/game';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import { useCommandReadOnly } from './CommandReadOnlyContext';

export interface GearBuyDialogProps {
  open: boolean;
  fromSectorId: string;
  level: number;
  maxCount: number;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export function GearBuyDialog({
  open,
  fromSectorId,
  level,
  maxCount,
  onClose,
  onSuccess,
}: GearBuyDialogProps) {
  const { lang, t } = useI18n();
  const { readOnly } = useCommandReadOnly();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const buyGearOrder = useGameStore((s) => s.buyGearOrder);

  const gmCfg = useMemo(
    () => sanitizeGearMarketConfig(adminConfig?.gearMarket),
    [adminConfig?.gearMarket]
  );

  const alliedDestinations = useMemo(() => {
    return getMapNodes()
      .filter((n) => {
        const bs = pilot.baseStates?.[n.id];
        return bs && bs.faction === 'allied' && bs.status === 'operational' && bs.life;
      })
      .map((n) => {
        const bs = pilot.baseStates?.[n.id];
        return {
          id: n.id,
          name: safeGetSectorDisplayName(lang, n.id),
          gap: bs?.life
            ? getBaseGarrisonGap(
                pilot,
                n.id,
                n.baseType,
                bs.life,
                adminConfig?.baseLife
              )
            : 0,
        };
      })
      .sort((a, b) => {
        if (a.id === fromSectorId && b.id !== fromSectorId) return 1;
        if (b.id === fromSectorId && a.id !== fromSectorId) return -1;
        if (b.gap !== a.gap) return b.gap - a.gap;
        return a.name.localeCompare(b.name);
      });
  }, [pilot, adminConfig, lang, fromSectorId]);

  const defaultToSectorId = useMemo(() => {
    const other = alliedDestinations.find((d) => d.id !== fromSectorId);
    return other?.id ?? alliedDestinations[0]?.id ?? fromSectorId;
  }, [alliedDestinations, fromSectorId]);

  const safeMax = Math.max(1, Math.floor(maxCount));
  const [quantity, setQuantity] = useState<number>(1);
  const [toSectorId, setToSectorId] = useState<string>(defaultToSectorId);
  const [payer, setPayer] = useState<GearBuyerKind>('nation');
  const [comboId, setComboId] = useState<string>('');
  const [extraEscorts, setExtraEscorts] = useState<number>(0);
  const [vssFleetId, setVssFleetId] = useState<string>('');
  const [vssGearCount, setVssGearCount] = useState<number>(0);
  const [vssInfoOpen, setVssInfoOpen] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuantity(1);
    setToSectorId(defaultToSectorId);
    setPayer('nation');
    setComboId('');
    setExtraEscorts(0);
    setVssFleetId('');
    setVssGearCount(0);
    setVssInfoOpen(false);
    setErrorMsg(null);
  }, [open, fromSectorId, level, defaultToSectorId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const sellerNode = useMemo(() => getMapNodeById(fromSectorId), [fromSectorId]);
  const sellerIsCapital = sellerNode?.baseType === 'capital';
  const sellerName = safeGetSectorDisplayName(lang, fromSectorId);

  const eligibleVssFleets = useMemo(
    () => getEligibleVssEscortFleets(pilot, fromSectorId, 'allied'),
    [pilot, fromSectorId]
  );

  const selectedVssEntry = useMemo(
    () => eligibleVssFleets.find((e) => e.fleet.id === vssFleetId) ?? null,
    [eligibleVssFleets, vssFleetId]
  );

  const effectiveVssCount = useMemo(() => {
    if (!selectedVssEntry) return 0;
    if (selectedVssEntry.allowedSizes.includes(vssGearCount)) {
      return vssGearCount;
    }
    return selectedVssEntry.allowedSizes[0] ?? 0;
  }, [selectedVssEntry, vssGearCount]);

  const quote = useMemo(() => {
    return quoteGearPurchase(
      pilot,
      {
        fromSectorId,
        toSectorId,
        level,
        count: Math.max(1, Math.min(safeMax, Math.floor(quantity || 1))),
        escortComboId: comboId || null,
        extraEscorts: Math.max(0, Math.floor(extraEscorts || 0)),
        vssFleetId: selectedVssEntry ? selectedVssEntry.fleet.id : null,
        vssGearCount: selectedVssEntry ? effectiveVssCount : 0,
      },
      adminConfig
    );
  }, [
    pilot,
    fromSectorId,
    toSectorId,
    level,
    safeMax,
    quantity,
    comboId,
    extraEscorts,
    selectedVssEntry,
    effectiveVssCount,
    adminConfig,
  ]);

  const routeSteps = useMemo(
    () => getRouteSecuritySteps(pilot, quote.path, adminConfig),
    [pilot, quote.path, adminConfig]
  );

  const payerBalance = useMemo(() => {
    if (payer === 'nation') return Math.max(0, Math.round(pilot.nationFund ?? 0));
    if (payer === 'chi_huy') return Math.max(0, Math.round(pilot.credits ?? 0));
    return Math.max(0, Math.round(pilot.baseStates?.[toSectorId]?.life?.fund ?? 0));
  }, [payer, pilot, toSectorId]);

  if (!open) return null;

  const canConfirm =
    !readOnly && quote.valid && payerBalance >= quote.invoiceTotalCr;

  const handleConfirm = () => {
    if (!canConfirm) return;
    const res = buyGearOrder(
      payer,
      fromSectorId,
      toSectorId,
      level,
      quote.count,
      {
        escortComboId: comboId || null,
        extraEscorts: Math.max(0, Math.floor(extraEscorts || 0)),
        vssFleetId: selectedVssEntry ? selectedVssEntry.fleet.id : null,
        vssGearCount: selectedVssEntry ? effectiveVssCount : 0,
      }
    );
    if (!res.ok) {
      setErrorMsg(res.reason ?? 'error');
      return;
    }
    const msg = t('gearMarket.feedback.bought', {
      count: quote.count,
      from: sellerName,
      to: safeGetSectorDisplayName(lang, toSectorId),
    });
    onSuccess?.(msg);
    onClose();
  };

  const normalEscortCost = quote.comboCostCr + quote.extraEscortCostCr;
  const normalEscortCount = quote.comboCount + quote.extraEscorts;

  return (
    <div
      data-testid="gear-buy-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('gearMarket.buyDialog.title', { seller: sellerName })}
      className="fixed inset-0 z-[85] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div
        data-testid="gear-buy-dialog"
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto overflow-x-hidden rounded-xl border border-slate-700 bg-[#0B1220] text-slate-100 shadow-2xl flex flex-col min-w-0"
      >
        <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-slate-900/80 min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-slate-100 break-words min-w-0">
            {t('gearMarket.buyDialog.title', { seller: sellerName })} (Lv.{level})
          </h2>
          <button
            type="button"
            data-testid="gear-buy-dialog-close"
            onClick={onClose}
            aria-label={t('gearMarket.btn.cancel')}
            className="min-h-[44px] min-w-[44px] rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-3 sm:p-4 space-y-4 text-xs sm:text-sm min-w-0">
          {/* Quantity + Destination */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-slate-300">
                {t('gearMarket.buyDialog.quantity')} (1–{safeMax})
              </span>
              <input
                type="number"
                data-testid="gear-buy-quantity"
                min={1}
                max={safeMax}
                value={quantity}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  if (!Number.isFinite(raw)) return;
                  setQuantity(Math.max(1, Math.min(safeMax, Math.floor(raw))));
                }}
                className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 font-mono-nums"
              />
            </label>

            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-slate-300">
                {t('gearMarket.buyDialog.deliverTo')}
              </span>
              <select
                data-testid="gear-buy-deliver-to"
                value={toSectorId}
                onChange={(e) => setToSectorId(e.target.value)}
                className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
              >
                {alliedDestinations.map((dest) => (
                  <option key={dest.id} value={dest.id}>
                    {dest.name}
                    {dest.gap > 0 ? ` (-${dest.gap} GEAR)` : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Funding source */}
          <div className="space-y-1.5 min-w-0">
            <span className="text-xs font-semibold text-slate-300 block">
              {t('gearMarket.buyDialog.payer')}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-w-0">
              {(
                [
                  ['nation', 'gearMarket.buyDialog.payerNation'],
                  ['chi_huy', 'gearMarket.buyDialog.payerCommander'],
                  ['base', 'gearMarket.buyDialog.payerBase'],
                ] as const
              ).map(([kind, labelKey]) => {
                const active = payer === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    data-testid={`gear-buy-payer-${kind}`}
                    aria-pressed={active}
                    onClick={() => setPayer(kind)}
                    className={`min-h-[44px] px-3 py-2 rounded border text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {t(labelKey)}
                  </button>
                );
              })}
            </div>
            <div
              data-testid="gear-buy-balance"
              className="text-xs text-slate-400 font-mono-nums"
            >
              {t('gearMarket.buyDialog.balanceLine', {
                balance: payerBalance.toLocaleString(locale),
              })}
            </div>
          </div>

          {/* Normal escort combo + extra escorts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-slate-300">
                {t('gearMarket.buyDialog.combo')}
              </span>
              <select
                data-testid="gear-buy-combo"
                value={comboId}
                onChange={(e) => setComboId(e.target.value)}
                className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
              >
                <option value="">{t('gearMarket.buyDialog.comboNone')}</option>
                {gmCfg.combos.map((c) => {
                  const locked = Boolean(c.capitalOnly && !sellerIsCapital);
                  const cost = computeComboEscortCost(c, gmCfg);
                  const name = lang === 'en' ? c.nameEn : c.nameVi;
                  const label = t('gearMarket.buyDialog.comboOption', {
                    name,
                    gear: c.count,
                    discount: c.discountPct,
                    cost: cost.toLocaleString(locale),
                  });
                  return (
                    <option key={c.id} value={c.id} disabled={locked}>
                      {locked
                        ? `${label} — ${t('gearMarket.buyDialog.comboCapitalOnly')}`
                        : label}
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="flex flex-col gap-1 min-w-0">
              <span className="text-xs font-semibold text-slate-300">
                {t('gearMarket.buyDialog.extraEscort')} (+
                {gmCfg.escortExtraCostPerGear.toLocaleString(locale)} CR/GEAR)
              </span>
              <input
                type="number"
                data-testid="gear-buy-extra-escorts"
                min={0}
                value={extraEscorts}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  if (!Number.isFinite(raw)) return;
                  setExtraEscorts(Math.max(0, Math.floor(raw)));
                }}
                className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 font-mono-nums"
              />
            </label>
          </div>

          {quote.escortHiredCount > 0 && (
            <p
              data-testid="gear-buy-shortfall-note"
              className="text-xs text-amber-200 rounded border border-amber-500/40 bg-amber-950/30 px-3 py-2 break-words"
            >
              {t('gearMarket.buyDialog.escortShortfallNote', {
                patrol: quote.escortSellerPatrolUsed,
                hired: quote.escortHiredCount,
              })}
            </p>
          )}

          {/* VSS Elite Fleet select + size + collapsible info */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-2.5 min-w-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
              <label className="flex flex-col gap-1 min-w-0">
                <span className="text-xs font-semibold text-slate-300">
                  {t('gearMarket.buyDialog.vssFleet')}
                </span>
                <select
                  data-testid="gear-buy-vss-fleet"
                  value={vssFleetId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setVssFleetId(nextId);
                    const found = eligibleVssFleets.find(
                      (item) => item.fleet.id === nextId
                    );
                    setVssGearCount(found?.allowedSizes[0] ?? 0);
                  }}
                  className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                >
                  <option value="">{t('gearMarket.buyDialog.vssNone')}</option>
                  {eligibleVssFleets.map((entry) => (
                    <option key={entry.fleet.id} value={entry.fleet.id}>
                      {entry.fleet.name} ({entry.fleet.pool.ready} GEAR ·{' '}
                      {safeGetSectorDisplayName(lang, entry.fleet.locationId)})
                    </option>
                  ))}
                </select>
              </label>

              {selectedVssEntry && (
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-semibold text-slate-300">
                    {t('gearMarket.buyDialog.vssSize')}
                  </span>
                  <select
                    data-testid="gear-buy-vss-size"
                    value={effectiveVssCount}
                    onChange={(e) =>
                      setVssGearCount(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                    }
                    className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 font-mono-nums"
                  >
                    {selectedVssEntry.allowedSizes.map((sz) => {
                      const isFull = sz === selectedVssEntry.fleet.pool.ready;
                      return (
                        <option key={sz} value={sz}>
                          {isFull
                            ? t('gearMarket.buyDialog.vssFull', { count: sz })
                            : `${sz} GEAR`}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}
            </div>

            {selectedVssEntry && (
              <div className="min-w-0">
                <button
                  type="button"
                  data-testid="gear-buy-vss-info-toggle"
                  aria-expanded={vssInfoOpen}
                  onClick={() => setVssInfoOpen((v) => !v)}
                  className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded border border-slate-700 bg-slate-950/70 hover:bg-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>{t('gearMarket.buyDialog.vssInfoToggle')}</span>
                  {vssInfoOpen ? (
                    <ChevronUp className="w-4 h-4 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 shrink-0" />
                  )}
                </button>
                {vssInfoOpen && (
                  <div
                    data-testid="gear-buy-vss-info-body"
                    className="mt-2 rounded border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs text-slate-300 break-words font-mono-nums"
                  >
                    {t('gearMarket.buyDialog.vssInfoDetail', {
                      location: safeGetSectorDisplayName(
                        lang,
                        selectedVssEntry.fleet.locationId
                      ),
                      ready: selectedVssEntry.fleet.pool.ready,
                      hops: selectedVssEntry.hopsToSeller,
                      days: quote.vssStagingDays,
                      ratio: `${Math.round(quote.vssRatio * 100)}%`,
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Route chips with security in words */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-2 min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {t('gearMarket.buyDialog.routeTitle')}
            </div>
            {routeSteps.length === 0 ? (
              <p className="text-xs text-rose-300">
                {t('gearMarket.buyDialog.noRoute')}
              </p>
            ) : (
              <div
                data-testid="gear-buy-route-chips"
                className="flex flex-wrap items-center gap-1.5 min-w-0"
              >
                {routeSteps.map((step, idx) => (
                  <span
                    key={`${step.sectorId}-${idx}`}
                    className="inline-flex flex-wrap items-center gap-1 max-w-full"
                  >
                    {idx > 0 && (
                      <span className="text-slate-500 text-xs" aria-hidden="true">
                        →
                      </span>
                    )}
                    <BaseLinkChip
                      sectorId={step.sectorId}
                      jumpToMapOutOfBattle
                    />
                    <span
                      data-testid={`gear-buy-route-sec-${step.sectorId}`}
                      className="text-[11px] px-1.5 py-0.5 rounded border border-slate-700 bg-slate-950 text-slate-300"
                    >
                      {lang === 'en' ? step.bandLabelEn : step.bandLabelVi}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Invoice breakdown (all numbers directly from engine quote) */}
          <div
            data-testid="gear-buy-invoice"
            className="rounded-lg border border-slate-700 bg-slate-950/90 p-3 space-y-1.5 font-mono-nums text-xs sm:text-sm min-w-0"
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400 font-sans">
              {t('gearMarket.buyDialog.invoiceTitle')}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-sans break-words min-w-0">
                {t('gearMarket.buyDialog.goodsCost', {
                  count: quote.count,
                  unit: quote.unitPriceCr.toLocaleString(locale),
                })}
              </span>
              <span
                data-testid="gear-buy-invoice-goods"
                className="text-slate-100 shrink-0"
              >
                {quote.gearSubtotalCr.toLocaleString(locale)} CR
              </span>
            </div>

            {normalEscortCount > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-300 font-sans break-words min-w-0">
                  {t('gearMarket.buyDialog.normalEscortCost', {
                    count: normalEscortCount,
                    hired: quote.escortHiredCount,
                  })}
                </span>
                <span
                  data-testid="gear-buy-invoice-normal-escort"
                  className="text-slate-100 shrink-0"
                >
                  {normalEscortCost.toLocaleString(locale)} CR
                </span>
              </div>
            )}

            {quote.vssGearCount > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-300 font-sans break-words min-w-0">
                  {t('gearMarket.buyDialog.vssEscortCost', {
                    count: quote.vssGearCount,
                  })}
                </span>
                <span
                  data-testid="gear-buy-invoice-vss"
                  className="text-slate-100 shrink-0"
                >
                  {quote.vssCostCr.toLocaleString(locale)} CR
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-sans break-words min-w-0">
                {t('gearMarket.buyDialog.vatLine', { pct: quote.vatPct })}
              </span>
              <span
                data-testid="gear-buy-invoice-vat"
                className="text-slate-100 shrink-0"
              >
                {quote.vatCr.toLocaleString(locale)} CR
              </span>
            </div>

            <div className="border-t border-slate-800 pt-2 mt-1 flex items-center justify-between gap-2 text-sm sm:text-base font-bold text-amber-300">
              <span className="font-sans">
                {t('gearMarket.buyDialog.totalLine')}
              </span>
              <span data-testid="gear-buy-invoice-total" className="shrink-0">
                {quote.invoiceTotalCr.toLocaleString(locale)} CR
              </span>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-300 break-words">{errorMsg}</p>
          )}
        </div>

        <footer className="px-4 py-3 border-t border-slate-800 bg-slate-900/80 flex flex-wrap items-center justify-end gap-2 min-w-0">
          <button data-tone="quiet"
            type="button"
            data-testid="gear-buy-cancel-btn"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
          ><BtnIcon n="cancel" gap />
            {t('gearMarket.btn.cancel')}
          </button>
          <button data-tone="buy"
            type="button"
            data-testid="gear-buy-confirm-btn"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-45 disabled:cursor-not-allowed text-amber-100 text-xs sm:text-sm font-bold cursor-pointer"
          ><BtnIcon n="buy" gap />
            {t('gearMarket.btn.confirmBuy')}
          </button>
        </footer>
      </div>
    </div>
  );
}
