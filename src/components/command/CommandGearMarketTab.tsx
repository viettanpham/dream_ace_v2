import { BtnIcon } from '../BtnIcon';
import { useMemo, useState } from 'react';
import { getMapNodes } from '../../data/maps';
import { NationalGearLine } from './NationalGearLine';
import {
  computeGearMarketUnitPrice,
  getActiveGearShipments,
  getBaseGarrisonGap,
  getGearShipmentDaysLeft,
  getGearTradeBoard,
  sanitizeGearMarketConfig,
} from '../../engine/gearMarket';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { ManagerActionPayer, NationInboxItem } from '../../types/game';
import { openEventMissionDialog } from '../EventMissionDialog';
import { BaseLinkChip, safeGetSectorDisplayName } from './BaseLinkChip';
import { useCommandReadOnly } from './CommandReadOnlyContext';
import { GearBuyDialog } from './GearBuyDialog';

export function CommandGearMarketTab() {
  const { lang, t } = useI18n();
  const { readOnly } = useCommandReadOnly();
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';

  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const setNationGearPrice = useGameStore((s) => s.setNationGearPrice);
  const resolveInboxItem = useGameStore((s) => s.resolveInboxItem);

  const gmCfg = useMemo(
    () => sanitizeGearMarketConfig(adminConfig?.gearMarket),
    [adminConfig?.gearMarket]
  );

  const currentDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));

  const board = useMemo(
    () => getGearTradeBoard(pilot, 'allied', adminConfig),
    [pilot, adminConfig]
  );

  const totalForSale = useMemo(
    () => board.listings.reduce((acc, row) => acc + row.offeredCount, 0),
    [board.listings]
  );

  const shortageBases = useMemo(() => {
    const rows: Array<{ sectorId: string; gap: number }> = [];
    for (const node of getMapNodes()) {
      const bs = pilot.baseStates?.[node.id];
      if (!bs || bs.faction !== 'allied' || bs.status !== 'operational' || !bs.life) {
        continue;
      }
      const gap = getBaseGarrisonGap(
        pilot,
        node.id,
        node.baseType,
        bs.life,
        adminConfig?.baseLife
      );
      if (gap > 0) {
        rows.push({ sectorId: node.id, gap });
      }
    }
    return rows.sort((a, b) => b.gap - a.gap);
  }, [pilot, adminConfig]);

  const totalShortage = useMemo(
    () => shortageBases.reduce((acc, r) => acc + r.gap, 0),
    [shortageBases]
  );

  const priceSummary = useMemo(() => {
    if (board.listings.length > 0) {
      let weightedCurrent = 0;
      let weightedStandard = 0;
      let totalQty = 0;
      for (const row of board.listings) {
        weightedCurrent += row.unitPriceCr * row.offeredCount;
        weightedStandard += row.standardUnitPriceCr * row.offeredCount;
        totalQty += row.offeredCount;
      }
      const avgCurrent = Math.round(weightedCurrent / Math.max(1, totalQty));
      const avgStandard = Math.round(weightedStandard / Math.max(1, totalQty));
      const diffPct =
        avgStandard > 0
          ? Math.round(((avgCurrent - avgStandard) / avgStandard) * 100)
          : 0;
      return { avgCurrent, avgStandard, diffPct };
    }
    const sampleNode = getMapNodes().find(
      (n) => pilot.baseStates?.[n.id]?.faction === 'allied'
    );
    const sample = sampleNode
      ? computeGearMarketUnitPrice(pilot, sampleNode.id, 5, adminConfig)
      : null;
    const avgCurrent = sample?.unitPriceCr ?? 0;
    const avgStandard = sample?.standardUnitPriceCr ?? 0;
    const diffPct =
      avgStandard > 0
        ? Math.round(((avgCurrent - avgStandard) / avgStandard) * 100)
        : 0;
    return { avgCurrent, avgStandard, diffPct };
  }, [board.listings, pilot, adminConfig]);

  const activeShipments = useMemo(
    () => getActiveGearShipments(pilot, 'allied'),
    [pilot]
  );

  const openGearAidItems = useMemo(
    () =>
      (pilot.nationInbox?.items ?? []).filter(
        (item) => item.kind === 'gear_aid' && item.status === 'open'
      ),
    [pilot.nationInbox]
  );

  const [buyTarget, setBuyTarget] = useState<{
    fromSectorId: string;
    level: number;
    maxCount: number;
  } | null>(null);

  const [priceDialogOpen, setPriceDialogOpen] = useState(false);
  const [priceInputPct, setPriceInputPct] = useState<number>(
    pilot.nationGearPriceOverridePct ?? gmCfg.baseMarkupPct
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  // Per-card edited amount & payer for gear_aid inbox cards
  const [aidAmounts, setAidAmounts] = useState<Record<string, number>>({});
  const [aidPayers, setAidPayers] = useState<Record<string, ManagerActionPayer>>({});

  const previewNewPrice = useMemo(() => {
    const sampleSector =
      board.listings[0]?.sectorId ??
      getMapNodes().find((n) => pilot.baseStates?.[n.id]?.faction === 'allied')?.id;
    const sampleLevel = board.listings[0]?.level ?? 5;
    if (!sampleSector) return priceSummary.avgCurrent;
    const previewPilot = {
      ...pilot,
      nationGearPriceOverridePct: Math.max(0, Math.round(priceInputPct || 0)),
    };
    return computeGearMarketUnitPrice(
      previewPilot,
      sampleSector,
      sampleLevel,
      adminConfig
    ).unitPriceCr;
  }, [board.listings, pilot, priceInputPct, adminConfig, priceSummary.avgCurrent]);

  const handleOpenPriceDialog = () => {
    setPriceInputPct(pilot.nationGearPriceOverridePct ?? gmCfg.baseMarkupPct);
    setPriceDialogOpen(true);
  };

  const handleConfirmPriceChange = () => {
    const nextPct = Math.max(0, Math.min(999999999, Math.round(priceInputPct || 0)));
    setNationGearPrice(nextPct);
    setPriceDialogOpen(false);
    setFeedback(t('gearMarket.feedback.priceUpdated'));
  };

  const handleResetAutoPrice = () => {
    setNationGearPrice(null);
    setFeedback(t('gearMarket.feedback.priceReset'));
  };

  const getAidRange = (item: NationInboxItem) => {
    const payload = (item.payload ?? {}) as Record<string, unknown>;
    const rawMin = Number(payload.minAmount ?? 0);
    const rawMax = Number(payload.maxAmount ?? item.amount ?? 0);
    const min = Math.max(0, Number.isFinite(rawMin) ? Math.round(rawMin) : 0);
    const max = Math.max(min, Number.isFinite(rawMax) ? Math.round(rawMax) : min);
    const current = aidAmounts[item.id] ?? Math.round(item.amount ?? max);
    return { min, max, value: Math.max(min, Math.min(max, current)) };
  };

  return (
    <div
      data-testid="command-gear-market-tab"
      className="space-y-4 text-xs sm:text-sm text-slate-100 min-w-0 max-w-full overflow-x-hidden"
    >
      {/* Summary sentences + price adjust buttons */}
      <section
        data-testid="gear-market-summary"
        className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 sm:p-4 space-y-2.5 min-w-0"
      >
        <p data-testid="gear-market-summary-forsale" className="text-slate-100 break-words">
          {t('gearMarket.summary.forSale', {
            count: totalForSale.toLocaleString(locale),
          })}
        </p>

        <NationalGearLine />

        <div
          data-testid="gear-market-summary-shortage"
          className="text-slate-200 flex flex-wrap items-center gap-1.5 break-words"
        >
          {totalShortage > 0 ? (
            <>
              <span>
                {t('gearMarket.summary.shortage', {
                  count: totalShortage.toLocaleString(locale),
                  list: '',
                }).replace(/:\s*\.$/, ':')}
              </span>
              {shortageBases.map((row) => (
                <span
                  key={row.sectorId}
                  className="inline-flex items-center gap-1"
                >
                  <BaseLinkChip sectorId={row.sectorId} jumpToMapOutOfBattle />
                  <span className="text-xs font-mono-nums text-amber-300">
                    (-{row.gap})
                  </span>
                </span>
              ))}
            </>
          ) : (
            <span>{t('gearMarket.summary.noShortage')}</span>
          )}
        </div>

        <p data-testid="gear-market-summary-price" className="text-slate-200 break-words">
          {priceSummary.diffPct < 0
            ? t('gearMarket.summary.priceCheaper', {
                pct: Math.abs(priceSummary.diffPct),
                current: priceSummary.avgCurrent.toLocaleString(locale),
                standard: priceSummary.avgStandard.toLocaleString(locale),
              })
            : priceSummary.diffPct > 0
              ? t('gearMarket.summary.priceDearer', {
                  pct: priceSummary.diffPct,
                  current: priceSummary.avgCurrent.toLocaleString(locale),
                  standard: priceSummary.avgStandard.toLocaleString(locale),
                })
              : t('gearMarket.summary.priceEqual', {
                  current: priceSummary.avgCurrent.toLocaleString(locale),
                })}
        </p>

        {typeof pilot.nationGearPriceOverridePct === 'number' &&
          pilot.nationGearPriceOverridePct > 0 && (
            <p
              data-testid="gear-market-override-active"
              className="text-xs text-amber-300 font-semibold break-words"
            >
              {t('gearMarket.summary.overrideActive', {
                pct: pilot.nationGearPriceOverridePct,
              })}
            </p>
          )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button data-tone="move"
            type="button"
            data-testid="gear-market-adjust-price-btn"
            disabled={readOnly}
            onClick={handleOpenPriceDialog}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-45 text-amber-100 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="move" gap />
            {t('gearMarket.btn.adjustPrice')}
          </button>
          <button data-tone="auto"
            type="button"
            data-testid="gear-market-reset-auto-btn"
            disabled={readOnly}
            onClick={handleResetAutoPrice}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-slate-200 text-xs font-semibold cursor-pointer"
          ><BtnIcon n="auto" gap />
            {t('gearMarket.btn.resetAuto')}
          </button>
        </div>

        {feedback && (
          <p
            data-testid="gear-market-feedback"
            className="text-xs text-emerald-300 font-medium break-words"
          >
            {feedback}
          </p>
        )}
      </section>

      {/* Bases currently selling GEAR */}
      <section
        data-testid="gear-market-board"
        className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 sm:p-4 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-200">
          {t('gearMarket.board.title')}
        </h3>
        {board.listings.length === 0 ? (
          <p className="text-xs text-slate-400">{t('gearMarket.board.empty')}</p>
        ) : (
          <ul className="space-y-2 min-w-0">
            {board.listings.map((row) => (
              <li
                key={`${row.sectorId}-lv${row.level}`}
                data-testid={`gear-market-listing-${row.sectorId}-${row.level}`}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <BaseLinkChip sectorId={row.sectorId} jumpToMapOutOfBattle />
                  <span className="text-xs font-mono-nums text-slate-200 break-words">
                    {t('gearMarket.board.rowMeta', {
                      level: row.level,
                      forSale: row.offeredCount.toLocaleString(locale),
                      price: row.unitPriceCr.toLocaleString(locale),
                    })}
                  </span>
                </div>
                <button data-tone="buy"
                  type="button"
                  data-testid={`gear-market-buy-btn-${row.sectorId}-${row.level}`}
                  disabled={readOnly}
                  onClick={() =>
                    setBuyTarget({
                      fromSectorId: row.sectorId,
                      level: row.level,
                      maxCount: row.offeredCount,
                    })
                  }
                  className="min-h-[44px] px-4 py-1.5 rounded-lg border border-cyan-500/60 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-45 text-cyan-100 text-xs font-semibold shrink-0 cursor-pointer"
                ><BtnIcon n="buy" gap />
                  {t('gearMarket.btn.buy')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Active shipments */}
      <section
        data-testid="gear-market-shipments"
        className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 sm:p-4 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-200">
          {t('gearMarket.shipments.title', { count: activeShipments.length })}
        </h3>
        {activeShipments.length === 0 ? (
          <p className="text-xs text-slate-400">
            {t('gearMarket.shipments.empty')}
          </p>
        ) : (
          <ul className="space-y-2.5 min-w-0">
            {activeShipments.map((sh) => {
              const fromName = safeGetSectorDisplayName(lang, sh.fromSectorId);
              const toName = safeGetSectorDisplayName(lang, sh.toSectorId);
              const daysLeft = getGearShipmentDaysLeft(sh, currentDay);
              const statusText =
                sh.status === 'ambushed'
                  ? t('gearMarket.shipments.statusAmbushed')
                  : sh.status === 'waiting_transport'
                    ? t('gearMarket.shipments.statusWaitingTransport')
                    : sh.status === 'waiting_vss'
                      ? t('gearMarket.shipments.statusWaitingVss', {
                          days: Math.max(
                            0,
                            (sh.vssStagingArrivalDay ?? currentDay) - currentDay
                          ),
                        })
                      : t('gearMarket.shipments.statusInTransit');
              const sentence = t('gearMarket.shipments.line', {
                from: `[${fromName}]`,
                to: `[${toName}]`,
                escortName: sh.escortName,
                escortCount: sh.escortRemaining,
                cargoCount: sh.cargo,
                daysLeft,
              });
              return (
                <li
                  key={sh.id}
                  data-testid={`gear-shipment-row-${sh.id}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/75 p-3 space-y-2 min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <BaseLinkChip sectorId={sh.fromSectorId} jumpToMapOutOfBattle />
                    <span className="text-slate-500 text-xs" aria-hidden="true">
                      →
                    </span>
                    <BaseLinkChip sectorId={sh.toSectorId} jumpToMapOutOfBattle />
                    <span
                      data-testid={`gear-shipment-status-${sh.id}`}
                      className={`text-xs px-2 py-0.5 rounded border font-semibold ${
                        sh.status === 'ambushed'
                          ? 'border-rose-500/70 bg-rose-950/70 text-rose-200'
                          : 'border-slate-700 bg-slate-900 text-slate-200'
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>

                  <p
                    data-testid={`gear-shipment-sentence-${sh.id}`}
                    className="text-xs sm:text-sm text-slate-200 break-words leading-relaxed"
                  >
                    {sentence}
                  </p>

                  {sh.status === 'ambushed' && (
                    <div>
                      <button data-tone="attack"
                        type="button"
                        data-testid={`gear-shipment-rescue-btn-${sh.id}`}
                        onClick={() =>
                          openEventMissionDialog({
                            kind: 'gearShipment',
                            shipmentId: sh.id,
                            baseSectorId: sh.ambushBaseId,
                            missionId: sh.ambushMissionId,
                          })
                        }
                        className="min-h-[44px] px-4 py-2 rounded-lg border border-rose-500/70 bg-rose-600/20 hover:bg-rose-600/30 text-rose-100 text-xs font-bold cursor-pointer"
                      ><BtnIcon n="attack" gap />
                        {t('gearMarket.btn.rescue')}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Bases requesting GEAR aid */}
      <section
        data-testid="gear-market-aid"
        className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 sm:p-4 space-y-2.5 min-w-0"
      >
        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-200">
          {t('gearMarket.aid.title')}
        </h3>
        {openGearAidItems.length === 0 ? (
          <p className="text-xs text-slate-400">{t('gearMarket.aid.empty')}</p>
        ) : (
          <div className="space-y-2.5 min-w-0">
            {openGearAidItems.map((item) => {
              const range = getAidRange(item);
              const payer: ManagerActionPayer = aidPayers[item.id] ?? 'nation';
              const payload = (item.payload ?? {}) as Record<string, unknown>;
              const gap = Number(payload.gap ?? 0);
              const count = Number(payload.maxCount ?? payload.minCount ?? 0);
              const level = Number(payload.gearLevel ?? 1);
              const sellerId = String(payload.fromSectorId ?? '');
              const sellerName = sellerId
                ? safeGetSectorDisplayName(lang, sellerId)
                : '';

              return (
                <div
                  key={item.id}
                  data-testid={`gear-aid-card-${item.id}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/80 p-3 space-y-2.5 min-w-0"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    {item.sectorId && (
                      <BaseLinkChip sectorId={item.sectorId} jumpToMapOutOfBattle />
                    )}
                    <span className="text-xs text-slate-200 break-words">
                      {t('gearMarket.aid.summary', {
                        gap,
                        count,
                        level,
                        from: sellerName,
                        cost: Math.round(item.amount ?? 0).toLocaleString(locale),
                      })}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 min-w-0">
                    <label className="flex flex-col gap-1 min-w-0">
                      <span className="text-xs text-slate-400">
                        {t('gearMarket.aid.amountLabel', {
                          min: range.min.toLocaleString(locale),
                          max: range.max.toLocaleString(locale),
                        })}
                      </span>
                      <input
                        type="number"
                        data-testid={`gear-aid-amount-${item.id}`}
                        min={range.min}
                        max={range.max}
                        value={range.value}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          if (!Number.isFinite(raw)) return;
                          const clamped = Math.max(
                            range.min,
                            Math.min(range.max, Math.round(raw))
                          );
                          setAidAmounts((prev) => ({ ...prev, [item.id]: clamped }));
                        }}
                        className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-100 font-mono-nums"
                      />
                    </label>

                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-xs text-slate-400">
                        {t('gearMarket.buyDialog.payer')}
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid={`gear-aid-payer-nation-${item.id}`}
                          aria-pressed={payer === 'nation'}
                          onClick={() =>
                            setAidPayers((prev) => ({ ...prev, [item.id]: 'nation' }))
                          }
                          className={`min-h-[44px] px-2 py-1 rounded border text-xs font-semibold cursor-pointer ${
                            payer === 'nation'
                              ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {t('gearMarket.aid.payerNation')}
                        </button>
                        <button
                          type="button"
                          data-testid={`gear-aid-payer-commander-${item.id}`}
                          aria-pressed={payer === 'commander'}
                          onClick={() =>
                            setAidPayers((prev) => ({
                              ...prev,
                              [item.id]: 'commander',
                            }))
                          }
                          className={`min-h-[44px] px-2 py-1 rounded border text-xs font-semibold cursor-pointer ${
                            payer === 'commander'
                              ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {t('gearMarket.aid.payerCommander')}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button data-tone="ok"
                      type="button"
                      data-testid={`gear-aid-approve-${item.id}`}
                      disabled={readOnly}
                      onClick={() =>
                        resolveInboxItem(item.id, 'approve', payer, range.value)
                      }
                      className="min-h-[44px] px-4 py-2 rounded-lg border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-45 text-emerald-100 text-xs font-semibold cursor-pointer"
                    ><BtnIcon n="ok" gap />
                      {t('gearMarket.btn.approve')}
                    </button>
                    <button data-tone="stop"
                      type="button"
                      data-testid={`gear-aid-reject-${item.id}`}
                      disabled={readOnly}
                      onClick={() => resolveInboxItem(item.id, 'reject')}
                      className="min-h-[44px] px-4 py-2 rounded-lg border border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-45 text-rose-100 text-xs font-semibold cursor-pointer"
                    ><BtnIcon n="no" gap />
                      {t('gearMarket.btn.reject')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Price adjustment confirm dialog */}
      {priceDialogOpen && (
        <div
          data-testid="gear-price-dialog-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={t('gearMarket.priceDialog.title')}
          className="fixed inset-0 z-[85] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3"
        >
          <div
            data-testid="gear-price-dialog"
            className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0B1220] p-4 space-y-3 text-slate-100 shadow-2xl min-w-0"
          >
            <h3 className="text-sm font-bold text-slate-100">
              {t('gearMarket.priceDialog.title')}
            </h3>

            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-300">
                {t('gearMarket.priceDialog.pctLabel')}
              </span>
              <input
                type="number"
                data-testid="gear-price-dialog-input"
                min={0}
                max={999999999}
                value={priceInputPct}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  if (!Number.isFinite(raw)) return;
                  setPriceInputPct(Math.max(0, Math.round(raw)));
                }}
                className="min-h-[44px] w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 font-mono-nums"
              />
            </label>

            <div className="rounded border border-slate-800 bg-slate-950/80 p-3 space-y-1 font-mono-nums text-xs">
              <div data-testid="gear-price-dialog-old" className="text-slate-300">
                {t('gearMarket.priceDialog.oldPrice', {
                  price: priceSummary.avgCurrent.toLocaleString(locale),
                })}
              </div>
              <div
                data-testid="gear-price-dialog-new"
                className="text-amber-300 font-bold"
              >
                {t('gearMarket.priceDialog.newPrice', {
                  price: previewNewPrice.toLocaleString(locale),
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button data-tone="quiet"
                type="button"
                data-testid="gear-price-dialog-cancel"
                onClick={() => setPriceDialogOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('gearMarket.btn.cancel')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="gear-price-dialog-confirm"
                onClick={handleConfirmPriceChange}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-amber-400/70 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs font-bold cursor-pointer"
              ><BtnIcon n="ok" gap />
                {t('gearMarket.priceDialog.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Buy dialog */}
      {buyTarget && (
        <GearBuyDialog
          open={true}
          fromSectorId={buyTarget.fromSectorId}
          level={buyTarget.level}
          maxCount={buyTarget.maxCount}
          onClose={() => setBuyTarget(null)}
          onSuccess={(msg) => setFeedback(msg)}
        />
      )}
    </div>
  );
}
