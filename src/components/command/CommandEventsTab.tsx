import { BtnIcon } from '../BtnIcon';
import { CalendarClock, ChevronDown, ChevronRight, Flag, Globe, Landmark, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  EVENT3_BE_BOI_TAI_CHINH_ID,
  EVENT3_NGAY_HOI_TUYEN_QUAN_ID,
  EVENT3_THANG_SAN_XUAT_ID,
} from '../../data/events';
import { getEnemyIntelLevel } from '../../engine/enemyFaction';
import {
  formatEffectDisplayLabel,
  formatEffectDisplayValue,
  getEffectKeyMeta,
} from '../../engine/baseEffects';
import {
  getActiveEventEffects,
  getEventCatalogScheduleView,
  getEventsCatalog,
  getNationEventCooldownLeftDays,
  type ActiveEventItemView,
} from '../../engine/event3';
import {
  formatEventEndDate,
  resolveEventScale,
  sanitizeEventScales,
  sanitizeEventSystemConfig,
  scaleEventEffects,
} from '../../engine/events';
import { sanitizeWorldTimeConfig } from '../../engine/migration';
import { useI18n } from '../../i18n';
import { useGameStore } from '../../store/useGameStore';
import type { EventLayer, Language } from '../../types/game';
import { formatWorldDuration } from '../../utils/worldClockView';

const LAYERS: readonly EventLayer[] = ['world', 'nation', 'base'];
type StatusFilter = 'active' | 'upcoming' | 'past';

function formatCr(n: number, lang: Language): string {
  return Math.round(n).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN');
}

function EventItemCard({
  item,
  lang,
  t,
}: {
  item: ActiveEventItemView;
  lang: Language;
  t: (k: any, p?: any) => string;
}) {
  const worldTime = useGameStore((s) => s.adminConfig.worldTime);
  const startText = formatEventEndDate(item.startDay + 1, worldTime, lang);

  return (
    <article
      data-testid={`event3-card-${item.rowId}`}
      className="rounded-lg border border-slate-800 bg-slate-900/75 p-3 space-y-2 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <h4 className="text-xs sm:text-sm font-bold text-slate-100 break-words">
            {item.name}
          </h4>
          {item.scaleName && (
            <span className="px-1.5 py-0.5 rounded border border-cyan-500/40 bg-cyan-500/10 text-[11px] font-semibold text-cyan-200 whitespace-nowrap">
              {item.scaleName}
            </span>
          )}
          {item.isEnemy && (
            <span
              data-testid={`event3-enemy-badge-${item.rowId}`}
              className="px-1.5 py-0.5 rounded border border-rose-500/40 bg-rose-500/10 text-[11px] font-semibold text-rose-200 whitespace-nowrap"
            >
              {item.nationName || (lang === 'en' ? 'Enemy' : 'Phe địch')}
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono tabular-nums text-amber-200/90 whitespace-nowrap">
          {item.status === 'upcoming'
            ? t('event3.startDateLabel', { date: startText })
            : item.endDateText
              ? t('event3.endDateLabel', { date: item.endDateText })
              : ''}
        </span>
      </div>

      {(item.placeName || (item.nationName && !item.isEnemy)) && (
        <div className="text-[11px] text-slate-300 flex flex-wrap gap-2">
          {item.nationName && !item.isEnemy && <span>{item.nationName}</span>}
          {item.placeName && <span>{item.placeName}</span>}
        </div>
      )}

      {item.description && (
        <p className="text-xs text-slate-400 leading-relaxed break-words">
          {item.description}
        </p>
      )}

      {item.effects.length > 0 && (
        <ul className="space-y-1 border-t border-slate-800/80 pt-2">
          {item.effects.map((eff, idx) => (
            <li
              key={`${eff.key}-${idx}`}
              className={`text-xs font-mono tabular-nums flex items-center justify-between gap-2 min-w-0 ${
                eff.polarity === 'good'
                  ? 'text-emerald-300'
                  : eff.polarity === 'bad'
                    ? 'text-rose-300'
                    : 'text-slate-200'
              }`}
            >
              <span className="break-words">{eff.displayText}</span>
              <span className="text-[10px] uppercase tracking-wide text-slate-400 shrink-0">
                {eff.polarity === 'good'
                  ? lang === 'en'
                    ? 'Good'
                    : 'Lợi'
                  : eff.polarity === 'bad'
                    ? lang === 'en'
                      ? 'Bad'
                      : 'Hại'
                    : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export function CommandEventsTab() {
  const { t, lang } = useI18n();
  const pilot = useGameStore((s) => s.pilot);
  const adminConfig = useGameStore((s) => s.adminConfig);
  const startNationEventAction = useGameStore((s) => s.startNationEventAction);
  const payEndFinancialScandalAction = useGameStore(
    (s) => s.payEndFinancialScandalAction
  );

  const [activeLayer, setActiveLayer] = useState<EventLayer>('world');
  const [statusByLayer, setStatusByLayer] = useState<Record<EventLayer, StatusFilter>>({
    world: 'active',
    nation: 'active',
    base: 'active',
  });
  const [selectedScales, setSelectedScales] = useState<Record<string, string>>({});
  const [nationFeedback, setNationFeedback] = useState<string | null>(null);
  const [openNationExpanded, setOpenNationExpanded] = useState(true);

  const worldDay = Math.max(0, Math.floor(pilot.worldClock?.worldDay ?? 0));
  const dpm = sanitizeWorldTimeConfig(adminConfig.worldTime).daysPerMonth || 30;
  const scales = useMemo(
    () => sanitizeEventScales(adminConfig.eventScales),
    [adminConfig.eventScales]
  );
  const sysCfg = useMemo(
    () => sanitizeEventSystemConfig(adminConfig.eventSystem),
    [adminConfig.eventSystem]
  );

  const totalsView = useMemo(
    () =>
      getActiveEventEffects(pilot, adminConfig, {
        worldDay,
        faction: 'allied',
        lang,
        includeEnemy: false,
      }),
    [pilot, adminConfig, worldDay, lang]
  );

  const schedulesByLayer = useMemo(() => {
    const intelFn = (secId: string) => getEnemyIntelLevel(pilot, secId);
    return {
      world: getEventCatalogScheduleView(pilot, adminConfig, {
        layer: 'world',
        faction: 'allied',
        worldDay,
        lang,
        includeEnemy: true,
      }),
      nation: getEventCatalogScheduleView(pilot, adminConfig, {
        layer: 'nation',
        faction: 'allied',
        worldDay,
        lang,
        includeEnemy: true,
      }),
      base: getEventCatalogScheduleView(pilot, adminConfig, {
        layer: 'base',
        faction: 'allied',
        worldDay,
        lang,
        includeEnemy: true,
        enemyBaseIntelLevel: intelFn,
      }),
    };
  }, [pilot, adminConfig, worldDay, lang]);

  const councilNationRows = useMemo(() => {
    const catalog = getEventsCatalog(adminConfig);
    return catalog.filter(
      (e) =>
        e.enabled &&
        e.layer === 'nation' &&
        e.trigger === 'council' &&
        (e.id === EVENT3_NGAY_HOI_TUYEN_QUAN_ID ||
          e.id === EVENT3_THANG_SAN_XUAT_ID ||
          true)
    );
  }, [adminConfig]);

  const activeScandal = useMemo(
    () =>
      (pilot.eventInstances ?? []).find(
        (i) =>
          i.rowId === EVENT3_BE_BOI_TAI_CHINH_ID &&
          i.faction === 'allied' &&
          worldDay >= i.startDay &&
          worldDay < i.endDay
      ),
    [pilot.eventInstances, worldDay]
  );

  const nationFund = Math.max(0, Math.round(pilot.nationFund ?? 0));
  const scandalCost = Math.round(
    (nationFund * sysCfg.councilScandalEndFundPct) / 100
  );

  const currentSchedule = schedulesByLayer[activeLayer];
  const currentStatus = statusByLayer[activeLayer];
  const visibleItems =
    currentStatus === 'active'
      ? currentSchedule.running
      : currentStatus === 'upcoming'
        ? currentSchedule.upcoming
        : currentSchedule.past;

  const layerIcon = (layer: EventLayer) => {
    if (layer === 'world') return <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />;
    if (layer === 'nation') return <Flag className="w-4 h-4 shrink-0" aria-hidden="true" />;
    return <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />;
  };

  return (
    <div data-testid="command-events-tab" className="space-y-4 min-w-0">
      {/* 1. Tổng cộng đang hưởng */}
      <section
        data-testid="command-events-totals"
        className="rounded-xl border border-amber-500/30 bg-slate-900/80 p-3 sm:p-4 space-y-2 min-w-0"
      >
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-300">
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('event3.totalHeader')}</span>
        </div>
        {totalsView.totals.length === 0 ? (
          <p className="text-xs text-slate-400">{t('event3.totalEmpty')}</p>
        ) : (
          <ul className="space-y-1.5 min-w-0">
            {totalsView.totals.map((tot) => (
              <li
                key={tot.key}
                data-testid={`event3-total-${tot.key}`}
                className={`text-xs sm:text-sm font-mono tabular-nums break-words flex items-start justify-between gap-2 ${
                  tot.polarity === 'good'
                    ? 'text-emerald-300'
                    : tot.polarity === 'bad'
                      ? 'text-rose-300'
                      : 'text-slate-100'
                }`}
              >
                <span className="min-w-0 break-words">{tot.summaryText}</span>
                <span className="text-[10px] uppercase text-slate-400 shrink-0 mt-0.5">
                  {tot.polarity === 'good'
                    ? lang === 'en'
                      ? 'Good'
                      : 'Lợi'
                    : tot.polarity === 'bad'
                      ? lang === 'en'
                        ? 'Bad'
                        : 'Hại'
                      : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Mở sự kiện quốc gia */}
      <section
        data-testid="command-events-open-nation"
        className="rounded-xl border border-slate-800 bg-slate-900/75 p-3 sm:p-4 space-y-3 min-w-0"
      >
        <button
          type="button"
          onClick={() => setOpenNationExpanded((p) => !p)}
          aria-expanded={openNationExpanded}
          className="w-full min-h-[44px] sm:min-h-[36px] flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <Flag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('event3.openNationTitle')}</span>
          </span>
          <span className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-slate-300">
            <span>{formatCr(nationFund, lang)} CR</span>
            {openNationExpanded ? (
              <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
            )}
          </span>
        </button>

        {openNationExpanded && (
          <div className="space-y-3 min-w-0">
            {activeScandal && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs text-rose-200 break-words">
                  {lang === 'en'
                    ? 'Financial Scandal active (-10% national income).'
                    : 'Bê bối tài chính đang diễn ra (-10% thu nhập quốc gia).'}
                </span>
                <button data-tone="buy"
                  type="button"
                  data-testid="event3-end-scandal-btn"
                  onClick={() => {
                    const res = payEndFinancialScandalAction();
                    if (res.ok) {
                      setNationFeedback(
                        lang === 'en'
                          ? `Paid ${formatCr(res.costCr, lang)} CR to end Financial Scandal.`
                          : `Đã chi ${formatCr(res.costCr, lang)} CR để dập tắt Bê bối tài chính.`
                      );
                    }
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-400/50 bg-rose-500/20 hover:bg-rose-500/30 text-xs font-semibold text-rose-100 cursor-pointer shrink-0"
                ><BtnIcon n="buy" gap />
                  {t('event3.endScandalBtn', { cost: formatCr(scandalCost, lang) })}
                </button>
              </div>
            )}

            {nationFeedback && (
              <div
                data-testid="command-events-nation-feedback"
                className="rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-3 py-2 text-xs text-cyan-200 break-words"
              >
                {nationFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
              {councilNationRows.map((row) => {
                const chosenScaleId = selectedScales[row.id] ?? 'normal';
                const scale = resolveEventScale(chosenScaleId, scales);
                const feeCr = Math.round((row.feeCr ?? 500000) * scale.feeMult);
                const cdLeft = getNationEventCooldownLeftDays(
                  pilot,
                  row.id,
                  'allied',
                  worldDay,
                  row.cooldownMonths ?? 12,
                  dpm
                );
                const scaledEffs = scaleEventEffects(row.baseEffects ?? [], scale);
                const canAfford = nationFund >= feeCr;
                const disabled = cdLeft > 0 || !canAfford || !sysCfg.enabled;

                let refuseReason = '';
                if (!sysCfg.enabled) {
                  refuseReason = t('event3.refuse.disabled');
                } else if (cdLeft > 0) {
                  refuseReason = t('event3.refuse.cooldown', {
                    time: formatWorldDuration(cdLeft, lang),
                  });
                } else if (!canAfford) {
                  refuseReason = t('event3.refuse.not_enough_cr');
                }

                return (
                  <div
                    key={row.id}
                    data-testid={`event3-open-nation-${row.id}`}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2.5 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-100 break-words">
                          {lang === 'en' ? row.nameEn : row.nameVi}
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5 break-words">
                          {((lang === 'en' ? row.descriptionEn : row.descriptionVi) ?? '').replace(
                            /<quốc gia>/g,
                            lang === 'en' ? 'Vanguard Solar States (VSS)' : 'Liên bang Thái Dương VSS'
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {scales.map((sc) => {
                        const active = sc.id === scale.id;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            data-testid={`event3-nation-scale-${row.id}-${sc.id}`}
                            onClick={() =>
                              setSelectedScales((prev) => ({
                                ...prev,
                                [row.id]: sc.id,
                              }))
                            }
                            className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                              active
                                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                                : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {lang === 'en' ? sc.nameEn : sc.nameVi}
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-xs font-mono tabular-nums space-y-1 text-slate-300">
                      <div>
                        {t('event3.dialog.feeLabel')}:{' '}
                        <span className="text-amber-300 font-semibold">
                          {formatCr(feeCr, lang)} CR
                        </span>
                      </div>
                      <ul className="space-y-0.5 text-[11px] text-emerald-300">
                        {scaledEffs.map((e, i) => {
                          const meta = getEffectKeyMeta(e.key);
                          const suffix =
                            meta?.status === 'later'
                              ? lang === 'en'
                                ? ' (pending)'
                                : ' (chờ)'
                              : '';
                          return (
                            <li key={`${e.key}-${i}`}>
                              {formatEffectDisplayLabel(e.key, lang)}{' '}
                              {formatEffectDisplayValue(e.key, e.value, lang)}
                              {suffix}
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    {refuseReason && (
                      <p className="text-[11px] text-amber-300 break-words">
                        {refuseReason}
                      </p>
                    )}

                    <button data-tone="see"
                      type="button"
                      data-testid={`event3-launch-nation-${row.id}`}
                      disabled={disabled}
                      onClick={() => {
                        const res = startNationEventAction(row.id, scale.id);
                        if (res.ok) {
                          setNationFeedback(
                            lang === 'en'
                              ? `Started ${row.nameEn} (${scale.nameEn}) for ${formatCr(res.feeCr ?? feeCr, lang)} CR.`
                              : `Đã mở ${row.nameVi} (${scale.nameVi}), chi ${formatCr(res.feeCr ?? feeCr, lang)} CR.`
                          );
                        } else if (res.reason === 'cooldown') {
                          setNationFeedback(
                            t('event3.refuse.cooldown', {
                              time: formatWorldDuration(res.cooldownLeftDays ?? 0, lang),
                            })
                          );
                        } else {
                          setNationFeedback(t('event3.refuse.not_enough_cr'));
                        }
                      }}
                      className={`w-full min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                        disabled
                          ? 'border-slate-700 bg-slate-800/60 text-slate-500 cursor-not-allowed'
                          : 'border-cyan-500/60 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 cursor-pointer'
                      }`}
                    ><BtnIcon n="see" gap />
                      {t('event3.openNationBtn')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Layer tabs: Thế giới / Quốc gia / Căn cứ */}
      <div className="space-y-3 min-w-0">
        <div
          role="tablist"
          aria-label={t('event3.admin.tabTitle')}
          className="grid grid-cols-3 gap-2 min-w-0"
        >
          {LAYERS.map((layer) => {
            const active = activeLayer === layer;
            const runningCount = schedulesByLayer[layer].running.length;
            return (
              <button
                key={layer}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`command-events-layer-${layer}`}
                onClick={() => setActiveLayer(layer)}
                className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors min-w-0 ${
                  active
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                {layerIcon(layer)}
                <span className="truncate">{t(`event3.layer.${layer}`)}</span>
                <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-slate-950/80 text-slate-200 shrink-0">
                  {runningCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status sub-tabs: Đang chạy / Sắp tới / Đã qua */}
        <div className="flex flex-wrap gap-2 min-w-0">
          {(['active', 'upcoming', 'past'] as const).map((st) => {
            const isSel = currentStatus === st;
            const count =
              st === 'active'
                ? currentSchedule.running.length
                : st === 'upcoming'
                  ? currentSchedule.upcoming.length
                  : currentSchedule.past.length;
            return (
              <button
                key={st}
                type="button"
                data-testid={`command-events-status-${activeLayer}-${st}`}
                onClick={() =>
                  setStatusByLayer((prev) => ({ ...prev, [activeLayer]: st }))
                }
                className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  isSel
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t(`event3.status.${st}`)}</span>
                <span className="font-mono tabular-nums">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Event list */}
        {visibleItems.length === 0 ? (
          <div
            data-testid="command-events-empty-list"
            className="rounded-lg border border-slate-800/80 bg-slate-900/50 p-4 text-xs text-slate-400"
          >
            {t('event3.emptyList')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-w-0">
            {visibleItems.map((item) => (
              <EventItemCard key={item.id} item={item} lang={lang} t={t} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
