import { BtnIcon } from '../BtnIcon';
import { Sparkles, Wallet, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DEFAULT_BASE_BUILDINGS } from '../../data/baseBuildings';
import { EVENT3_THANG_TRI_AN_ID } from '../../data/events';
import {
  formatEffectDisplayLabel,
  formatEffectDisplayValue,
  getEffectKeyMeta,
} from '../../engine/baseEffects';
import {
  BASE_PAID_ROW_IDS,
  getExtendableStationedFleetsAtBase,
  quotePaidBaseEvent,
} from '../../engine/baseEvents';
import { getActiveEventEffects, getEventsCatalog } from '../../engine/event3';
import { sanitizeEventScales } from '../../engine/events';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { Language } from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';

interface BaseEventsSectionProps {
  sectorId: string;
  isAllied: boolean;
}

function formatCr(n: number, lang: Language): string {
  return Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

export function BaseEventsSection({ sectorId, isAllied }: BaseEventsSectionProps) {
  const { t, lang } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const startPaidBaseEventAction = useGameStore((s) => s.startPaidBaseEventAction);
  const depositBaseEventFundAction = useGameStore(
    (s) => s.depositBaseEventFundAction
  );
  const transferBaseFundToEventFundAction = useGameStore(
    (s) => s.transferBaseFundToEventFundAction
  );

  const [dialogRowId, setDialogRowId] = useState<string | null>(null);
  const [selectedScaleId, setSelectedScaleId] = useState<string>('normal');
  const [tickedFleetIds, setTickedFleetIds] = useState<string[]>([]);
  const [fundAmountInput, setFundAmountInput] = useState<string>('500000');
  const [feedback, setFeedback] = useState<string | null>(null);

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const bs = pilot.baseStates?.[sectorId];
  const life = bs?.life;
  const scales = useMemo(
    () => sanitizeEventScales(adminConfig.eventScales),
    [adminConfig.eventScales]
  );

  const baseEventsView = useMemo(
    () =>
      getActiveEventEffects(pilot, adminConfig, {
        worldDay,
        faction: isAllied ? 'allied' : 'hostile',
        sectorId,
        lang,
        includeEnemy: false,
      }),
    [pilot, adminConfig, worldDay, isAllied, sectorId, lang]
  );

  const paidRows = useMemo(() => {
    const catalog = getEventsCatalog(adminConfig);
    return BASE_PAID_ROW_IDS.map((id) => catalog.find((e) => e.id === id)).filter(
      (e): e is NonNullable<typeof e> => Boolean(e && e.enabled)
    );
  }, [adminConfig]);

  const activeNamesLine = useMemo(() => {
    const baseOnly = baseEventsView.events.filter((e) => e.layer === 'base');
    if (baseOnly.length === 0) return t('event3.baseNone');
    return baseOnly
      .map((e) => (e.scaleName ? `${e.name} (${e.scaleName})` : e.name))
      .join(' · ');
  }, [baseEventsView.events, t]);

  const dialogRow = useMemo(
    () => (dialogRowId ? paidRows.find((r) => r.id === dialogRowId) ?? null : null),
    [dialogRowId, paidRows]
  );

  const extendableFleets = useMemo(
    () =>
      dialogRowId === EVENT3_THANG_TRI_AN_ID
        ? getExtendableStationedFleetsAtBase(
            pilot,
            sectorId,
            isAllied ? 'allied' : 'hostile'
          )
        : [],
    [dialogRowId, pilot, sectorId, isAllied]
  );

  const dialogQuote = useMemo(() => {
    if (!dialogRowId) return null;
    return quotePaidBaseEvent(
      pilot,
      sectorId,
      dialogRowId,
      selectedScaleId,
      worldDay,
      adminConfig,
      { extendFleetIds: tickedFleetIds }
    );
  }, [
    dialogRowId,
    pilot,
    sectorId,
    selectedScaleId,
    worldDay,
    adminConfig,
    tickedFleetIds,
  ]);

  const eventFund = Math.round(life?.eventFund ?? 0);
  const isEventFundDebt = eventFund < 0;

  const buildingNameForId = (bId?: string): string => {
    if (!bId) return '';
    const catalog =
      adminConfig.baseLife?.buildings?.catalog &&
      adminConfig.baseLife.buildings.catalog.length > 0
        ? adminConfig.baseLife.buildings.catalog
        : DEFAULT_BASE_BUILDINGS;
    const def = catalog.find((d) => d.id === bId);
    if (!def) return bId;
    return lang === 'en' ? def.nameEn : def.nameVi;
  };

  const formatRefuseReason = (q: NonNullable<typeof dialogQuote>): string => {
    if (q.ok || !q.reason) return '';
    if (q.reason === 'cooldown') {
      return t('event3.refuse.cooldown', {
        time: formatWorldDuration(q.cooldownLeftDays, lang),
      });
    }
    if (q.reason === 'needs_building') {
      return t('event3.refuse.needs_building', {
        building: buildingNameForId(q.needsBuildingId),
      });
    }
    if (q.reason === 'needs_event_fund') {
      return t('event3.refuse.needs_event_fund', {
        required: formatCr(q.eventFundRequired ?? 0, lang),
        current: formatCr(q.eventFundBefore, lang),
      });
    }
    if (q.reason === 'not_enough_cr') {
      return t('event3.refuse.not_enough_cr');
    }
    if (q.reason === 'wrong_faction') {
      return t('event3.refuse.wrong_faction');
    }
    return t('event3.refuse.disabled');
  };

  return (
    <div data-testid="base-events-section" className="space-y-3 min-w-0">
      {/* Summary line */}
      <div
        data-testid="base-events-summary-line"
        className="rounded-lg border border-amber-500/30 bg-slate-900/75 px-3 py-2 text-xs sm:text-sm text-slate-100 flex flex-wrap items-center gap-1.5 min-w-0"
      >
        <Sparkles className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
        <span className="font-semibold text-amber-200">{t('event3.baseLineLabel')}</span>
        <span className="break-words">{activeNamesLine}</span>
      </div>

      {/* Base totals block */}
      <div
        data-testid="base-events-totals"
        className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5 min-w-0"
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
          {t('event3.totalHeader')}
        </div>
        {baseEventsView.totals.length === 0 ? (
          <p className="text-xs text-slate-400">{t('event3.totalEmpty')}</p>
        ) : (
          <ul className="space-y-1">
            {baseEventsView.totals.map((tot) => (
              <li
                key={tot.key}
                className={`text-xs font-mono tabular-nums break-words ${
                  tot.polarity === 'good'
                    ? 'text-emerald-300'
                    : tot.polarity === 'bad'
                      ? 'text-rose-300'
                      : 'text-slate-200'
                }`}
              >
                {tot.summaryText}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Quỹ tổ chức sự kiện */}
      {isAllied && life && (
        <div
          data-testid="base-event-fund-box"
          className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-2.5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
              <span>{t('event3.eventFundTitle')}</span>
            </span>
            <span
              data-testid="base-event-fund-value"
              className={`text-xs sm:text-sm font-mono tabular-nums font-bold ${
                isEventFundDebt ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {formatCr(eventFund, lang)} CR{' '}
              {isEventFundDebt ? t('event3.eventFundDebtTag') : ''}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 min-w-0">
            <input
              type="number"
              min={1}
              value={fundAmountInput}
              onChange={(e) => setFundAmountInput(e.target.value)}
              aria-label={t('event3.eventFundTitle')}
              className="min-h-[44px] sm:min-h-[36px] flex-1 min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-100"
            />
            <button data-tone="buy"
              type="button"
              data-testid="base-event-fund-deposit-btn"
              onClick={() => {
                const amt = Math.floor(Number(fundAmountInput) || 0);
                const res = depositBaseEventFundAction(sectorId, amt);
                setFeedback(
                  res.ok
                    ? lang === 'en'
                      ? `Deposited ${formatCr(amt, lang)} CR into Event Hosting Fund.`
                      : `Chỉ huy đã nạp ${formatCr(amt, lang)} CR vào Quỹ tổ chức sự kiện.`
                    : t('event3.refuse.not_enough_cr')
                );
              }}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-100 cursor-pointer shrink-0"
            ><BtnIcon n="buy" gap />
              {t('event3.eventFundDeposit')}
            </button>
            <button data-tone="buy"
              type="button"
              data-testid="base-event-fund-transfer-btn"
              onClick={() => {
                const amt = Math.floor(Number(fundAmountInput) || 0);
                const res = transferBaseFundToEventFundAction(sectorId, amt);
                setFeedback(
                  res.ok
                    ? lang === 'en'
                      ? `Transferred ${formatCr(amt, lang)} CR from base fund.`
                      : `Đã chuyển ${formatCr(amt, lang)} CR từ quỹ căn cứ.`
                    : t('event3.refuse.not_enough_cr')
                );
              }}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer shrink-0"
            ><BtnIcon n="buy" gap />
              {t('event3.eventFundTransfer')}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          data-testid="base-events-feedback"
          className="rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-3 py-2 text-xs text-cyan-200 break-words"
        >
          {feedback}
        </div>
      )}

      {/* Tổ chức sự kiện buttons */}
      {isAllied && life && (
        <div className="space-y-2 min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {t('event3.organizeTitle')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 min-w-0">
            {paidRows.map((row) => (
              <button
                key={row.id}
                type="button"
                data-testid={`base-organize-btn-${row.id}`}
                onClick={() => {
                  setDialogRowId(row.id);
                  setSelectedScaleId('normal');
                  setTickedFleetIds([]);
                }}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-700 bg-slate-900/80 hover:border-amber-400/60 hover:bg-slate-800/80 text-left text-xs font-semibold text-slate-100 cursor-pointer transition-colors min-w-0"
              >
                <div className="truncate">{lang === 'en' ? row.nameEn : row.nameVi}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Scale choice confirmation dialog */}
      {dialogRow && dialogQuote && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="base-organize-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-700 bg-[#0B101C] p-4 space-y-3 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-100 break-words">
                  {lang === 'en' ? dialogRow.nameEn : dialogRow.nameVi}
                </h3>
                <p className="text-xs text-slate-400 mt-1 break-words">
                  {lang === 'en' ? dialogRow.descriptionEn : dialogRow.descriptionVi}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('event3.dialog.cancel')}
                onClick={() => setDialogRowId(null)}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scale selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-300">
                {t('event3.dialog.scaleLabel')}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {scales.map((sc) => {
                  const active = sc.id === selectedScaleId;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      data-testid={`base-organize-scale-${sc.id}`}
                      onClick={() => setSelectedScaleId(sc.id)}
                      className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {lang === 'en' ? sc.nameEn : sc.nameVi}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stationed fleets checkboxes for Tháng trị an */}
            {dialogRow.id === EVENT3_THANG_TRI_AN_ID && extendableFleets.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 space-y-1.5">
                <div className="text-xs font-semibold text-slate-200">
                  {t('event3.dialog.extendFleetsLabel')}
                </div>
                {extendableFleets.map((entry) => {
                  const checked = tickedFleetIds.includes(entry.fleet.id);
                  return (
                    <label
                      key={entry.fleet.id}
                      className="min-h-[36px] flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setTickedFleetIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== entry.fleet.id)
                                : [...prev, entry.fleet.id]
                            )
                          }
                        />
                        <span className="truncate">
                          {entry.fleet.name}
                          {entry.isEliteVss ? ' (VSS)' : ''}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-amber-300 shrink-0">
                        +{formatCr(entry.extendCostCr, lang)} CR
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Fee, Fund left, Effects */}
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                <span className="text-slate-400">{t('event3.dialog.feeLabel')}</span>
                <span data-testid="base-organize-fee" className="font-bold text-amber-300">
                  {formatCr(dialogQuote.feeCr, lang)} CR
                </span>
              </div>
              {dialogQuote.isRepeatDoubled && (
                <div className="text-[11px] text-amber-300">
                  {t('event3.dialog.repeatDoubled')}
                </div>
              )}
              <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                <span className="text-slate-400">{t('event3.dialog.fundLeftLabel')}</span>
                <span
                  data-testid="base-organize-fund-left"
                  className={
                    dialogQuote.fundAfter < 0 ? 'text-rose-300 font-bold' : 'text-slate-100'
                  }
                >
                  {formatCr(dialogQuote.fundAfter, lang)} CR
                </span>
              </div>
              {dialogQuote.eventFundRequired !== undefined && (
                <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
                  <span className="text-slate-400">
                    {t('event3.dialog.eventFundReqLabel')}
                  </span>
                  <span className="text-cyan-200">
                    {formatCr(dialogQuote.eventFundRequired, lang)} CR (
                    {formatCr(dialogQuote.eventFundBefore, lang)} CR)
                  </span>
                </div>
              )}

              <ul className="border-t border-slate-800 pt-2 space-y-1 font-mono tabular-nums">
                {dialogQuote.scaledEffects.map((e, i) => {
                  const meta = getEffectKeyMeta(e.key);
                  const suffix =
                    meta?.status === 'later'
                      ? lang === 'en'
                        ? ' (pending)'
                        : ' (chờ)'
                      : '';
                  return (
                    <li key={`${e.key}-${i}`} className="text-emerald-300">
                      {formatEffectDisplayLabel(e.key, lang)}{' '}
                      {formatEffectDisplayValue(e.key, e.value, lang)}
                      {suffix}
                    </li>
                  );
                })}
              </ul>
            </div>

            {!dialogQuote.ok && (
              <div
                data-testid="base-organize-refuse"
                className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200 break-words"
              >
                {formatRefuseReason(dialogQuote)}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button data-tone="quiet"
                type="button"
                data-testid="base-organize-cancel-btn"
                onClick={() => setDialogRowId(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              ><BtnIcon n="cancel" gap />
                {t('event3.dialog.cancel')}
              </button>
              <button data-tone="ok"
                type="button"
                data-testid="base-organize-confirm-btn"
                disabled={!dialogQuote.ok}
                onClick={() => {
                  const res = startPaidBaseEventAction(
                    sectorId,
                    dialogRow.id,
                    selectedScaleId,
                    tickedFleetIds
                  );
                  if (res.ok) {
                    setFeedback(
                      lang === 'en'
                        ? `Started ${dialogRow.nameEn}.`
                        : `Đã tổ chức ${dialogRow.nameVi}.`
                    );
                    setDialogRowId(null);
                  }
                }}
                className={`min-h-[44px] px-4 py-2 rounded-lg border text-xs font-bold ${
                  dialogQuote.ok
                    ? 'border-amber-400 bg-amber-500/25 hover:bg-amber-500/35 text-amber-100 cursor-pointer'
                    : 'border-slate-700 bg-slate-800/60 text-slate-500 cursor-not-allowed'
                }`}
              ><BtnIcon n="ok" gap />
                {t('event3.dialog.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
